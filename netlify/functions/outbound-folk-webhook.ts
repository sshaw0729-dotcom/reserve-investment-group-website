import type { Handler } from "@netlify/functions";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { FolkPerson } from "./lib/folk";
import { buildLeadFromFolkPerson, isWebsiteLead } from "./lib/outbound-lead";
import { outboundLiveEnabled } from "./lib/outbound-mode";
import { createOutboundWriter } from "./lib/outbound-folk-writer";
import { liveDeps, runLeadOnce } from "./lib/outbound-runner";

// Folk webhook receiver — THE trigger for the outbound sequence.
//
// TRIGGER DECISION (phase 3a): the Folk `person.created` webhook
// drives the sequence; the 5-minute scheduler tick
// (outbound-sequence-tick.ts) is the sweeper/safety net, not the
// primary path. Why: the stamped cadence's entire value is latency —
// Text 1 ≤60 seconds and the AI call at ~minute 5 (§1.2, §1.4). A
// scheduler-only design adds up to a full tick of delay before Text 1
// even fires, and the spec's §5.3 architecture is explicit: "Folk →
// orchestrator: Folk's REST API + webhooks (person.created event)".
// The tick still re-checks every due step each pass, so a missed or
// delayed webhook degrades to scheduler latency instead of a lost
// lead. Both paths run the same runLeadOnce, so behavior cannot drift.
//
// This receiver is NOT registered with Folk in phase 3a — creating the
// webhook is a phase-3b step. Signature: Folk signs deliveries per the
// Standard Webhooks spec (HMAC-SHA256 over
// `${webhook-id}.${webhook-timestamp}.${body}`, key = the base64 secret
// after the `whsec_` prefix, header `webhook-signature: v1,<base64>`).
// FOLK_WEBHOOK_SECRET is a phase-3b env var; while it is unset the
// handler logs a loud warning and proceeds (shadow posture — sends and
// Folk writes are log-only anyway until OUTBOUND_LIVE is set).

const MAX_BODY_BYTES = 262_144;
const TIMESTAMP_TOLERANCE_SECONDS = 300;

export function verifyFolkWebhookSignature(input: {
  body: string;
  id?: string;
  timestamp?: string;
  signature?: string;
  secret?: string;
  now?: Date;
}): boolean {
  const { body, id, timestamp, signature, secret } = input;
  if (!secret || !id || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000);
  if (Math.abs(nowSec - ts) > TIMESTAMP_TOLERANCE_SECONDS) return false;
  const keyB64 = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  let key: Buffer;
  try {
    key = Buffer.from(keyB64, "base64");
  } catch {
    return false;
  }
  if (key.length === 0) return false;
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${body}`)
    .digest("base64");
  const expectedBuf = Buffer.from(expected);
  return signature.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    const sigBuf = Buffer.from(sig);
    return sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
  });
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

  const secret = process.env.FOLK_WEBHOOK_SECRET;
  if (secret) {
    const verified = verifyFolkWebhookSignature({
      body: rawBody,
      id: event.headers["webhook-id"],
      timestamp: event.headers["webhook-timestamp"],
      signature: event.headers["webhook-signature"],
      secret,
    });
    if (!verified) {
      console.log("[outbound-folk-webhook] rejected unverified delivery");
      return { statusCode: 401, body: JSON.stringify({ ok: false, error: "bad_signature" }) };
    }
  } else {
    console.log(
      "[outbound-folk-webhook] FOLK_WEBHOOK_SECRET unset — signature NOT verified (shadow posture)"
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody || "{}") as Record<string, unknown>;
  } catch {
    return { statusCode: 400, body: JSON.stringify({ ok: false }) };
  }

  const eventType = typeof payload.type === "string" ? payload.type : "";
  if (eventType !== "person.created") {
    return { statusCode: 200, body: JSON.stringify({ ok: true, ignored: eventType || "unknown" }) };
  }

  const person = (payload.data ?? payload) as FolkPerson;
  if (!person || typeof person.id !== "string" || !person.id) {
    return { statusCode: 200, body: JSON.stringify({ ok: true, ignored: "no_person" }) };
  }
  if (!isWebsiteLead(person)) {
    return { statusCode: 200, body: JSON.stringify({ ok: true, ignored: "not_website_leads_group" }) };
  }

  const lead = buildLeadFromFolkPerson(person);
  const result = await runLeadOnce(lead, new Date(), liveDeps(createOutboundWriter()));

  return {
    statusCode: 200,
    body: JSON.stringify({
      ok: true,
      shadow: !outboundLiveEnabled(),
      personId: person.id,
      decision: result.decision.kind,
    }),
  };
};
