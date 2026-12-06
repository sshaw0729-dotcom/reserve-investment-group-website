import type { Handler } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";
import { folkFindPersonByPhone, type FolkPerson } from "./lib/folk";
import { buildLeadFromFolkPerson } from "./lib/outbound-lead";
import { emitShadowLog, outboundLiveEnabled } from "./lib/outbound-mode";
import { createOutboundWriter, type FolkSequenceWriter } from "./lib/outbound-folk-writer";
import { parseQuoInbound, type QuoInboundMessage } from "./lib/outbound-quo";
import {
  applyTransitionToLead,
  transitionForSmsReply,
} from "./lib/outbound-stops";
import type { SequenceLead } from "./lib/outbound-engine";

// Quo inbound-message webhook — the reply-detection leg (spec §5.3.3).
//
// The moment a lead texts back, the sequence stops permanently (§1.3)
// and Bethany owns the conversation from the shared Quo inbox. This
// handler classifies the reply (STOP/opt-out vs wrong number vs
// substantive reply) and applies the §1.3 transition to the Folk
// record through the writer. A bare STOP is never replied to — this
// handler sends nothing, ever.
//
// NOT registered with Quo in phase 3a (webhook creation is phase 3b).
// If QUO_WEBHOOK_SECRET is set, deliveries must carry it in the
// `x-quo-webhook-secret` header; while unset, the handler logs a
// warning and proceeds (shadow posture: the writer is log-only until
// OUTBOUND_LIVE is set, so an unverified delivery cannot mutate a real
// record in phase 3a).

const MAX_BODY_BYTES = 65_536;

export type QuoWebhookDeps = {
  resolveLeadByPhone: (phone: string) => Promise<SequenceLead | null>;
  writer: FolkSequenceWriter;
};

export async function defaultResolveLeadByPhone(phone: string): Promise<SequenceLead | null> {
  const person: FolkPerson | null = await folkFindPersonByPhone(phone);
  if (!person) return null;
  return buildLeadFromFolkPerson(person);
}

export async function handleQuoInbound(
  inbound: QuoInboundMessage,
  deps: QuoWebhookDeps,
  now: Date = new Date()
): Promise<{ handled: boolean; reason?: string; status?: string }> {
  const lead = await deps.resolveLeadByPhone(inbound.from);
  if (!lead) {
    emitShadowLog({
      source: "quo-webhook",
      action: "inbound_unresolved_sender",
      detail: { from: inbound.from, note: "No Website Leads record matched the sender number" },
    });
    return { handled: false, reason: "sender_not_in_crm" };
  }

  const transition = transitionForSmsReply(lead, inbound.body, now);
  await deps.writer.updateWorkflowFields(lead.personId, transition.folkFields);
  await deps.writer.createNote(lead.personId, transition.note);
  const stopped = applyTransitionToLead(lead, transition);
  emitShadowLog({
    source: "quo-webhook",
    personId: lead.personId,
    action: "sequence_stopped",
    detail: {
      reason: transition.reason,
      status: stopped.status,
      suppressNumber: transition.suppressNumber,
    },
  });
  return { handled: true, status: transition.status };
}

function secretMatches(provided: string | undefined): boolean {
  const expected = process.env.QUO_WEBHOOK_SECRET;
  if (!expected) return true; // unset → shadow posture (warning logged by caller)
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: { Allow: "POST" }, body: "Method Not Allowed" };
  }
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : event.body ?? "";
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return { statusCode: 413, body: JSON.stringify({ ok: false }) };
  }

  if (!process.env.QUO_WEBHOOK_SECRET) {
    console.log("[outbound-quo-webhook] QUO_WEBHOOK_SECRET unset — delivery not authenticated (shadow posture)");
  } else if (!secretMatches(event.headers["x-quo-webhook-secret"])) {
    return { statusCode: 401, body: JSON.stringify({ ok: false, error: "bad_secret" }) };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ ok: false }) };
  }

  const inbound = parseQuoInbound(payload);
  if (!inbound) {
    return { statusCode: 200, body: JSON.stringify({ ok: true, ignored: "not_inbound_message" }) };
  }

  const result = await handleQuoInbound(inbound, {
    resolveLeadByPhone: defaultResolveLeadByPhone,
    writer: createOutboundWriter(),
  });

  return {
    statusCode: 200,
    body: JSON.stringify({ ok: true, shadow: !outboundLiveEnabled(), ...result }),
  };
};
