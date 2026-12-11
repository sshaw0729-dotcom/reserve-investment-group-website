import type { Handler } from "@netlify/functions";
import { folkGetPersonById, folkFindPersonByPhone } from "./lib/folk";
import { buildLeadFromFolkPerson } from "./lib/outbound-lead";
import { emitShadowLog, outboundLiveEnabled } from "./lib/outbound-mode";
import { createOutboundWriter, type FolkSequenceWriter } from "./lib/outbound-folk-writer";
import {
  effectiveDisposition,
  parseRetellCallEvent,
  verifyRetellSignature,
  type RetellCallEvent,
} from "./lib/outbound-retell";
import {
  transitionForCallOutcome,
  type CallDisposition,
} from "./lib/outbound-stops";
import {
  createShadowDraftStager,
  stageW1FollowUp,
  type W1StagingDeps,
  type W1StagingRecord,
} from "./lib/outbound-w1";
import type { SequenceLead } from "./lib/outbound-engine";

// Retell end-of-call webhook — the call-outcome leg (spec §5.3.4).
//
// Retell's webhook returns the transcript, recording URL and post-call
// analysis; this handler turns the analysis disposition into the Folk
// write the spec requires: Last Call Outcome + a §6.6 note on every
// call, and a permanent sequence stop when the lead booked, engaged,
// asked for a human, revoked consent, or turned out to be a wrong
// number. Spoken revocation is flagged urgent for Bethany's same-day
// review (§1.3.3).
//
// NOT registered with Retell in phase 3a (the account doesn't exist
// yet; registration is phase 3b). Signature: HMAC-SHA256 of the raw
// body keyed by the Retell API key (`x-retell-signature`). While
// RETELL_API_KEY is unset there is nothing to verify against — the
// handler logs a warning and proceeds (shadow posture: the writer is
// log-only until OUTBOUND_LIVE is set).

const MAX_BODY_BYTES = 1_048_576;

const DISPOSITIONS: ReadonlySet<string> = new Set([
  "booked",
  "engaged",
  "optout",
  "no_answer",
  "voicemail_left",
  "wrong_number",
  "human_requested",
]);

export type RetellWebhookDeps = {
  resolveLead: (evt: RetellCallEvent) => Promise<SequenceLead | null>;
  writer: FolkSequenceWriter;
  /** W1 Loop Closer staging (task + draft + register), run after the
   * note for call_analyzed events only. Optional: callers that do not
   * wire it get the pre-merge behavior exactly. */
  w1?: W1StagingDeps;
};

export async function defaultResolveRetellLead(evt: RetellCallEvent): Promise<SequenceLead | null> {
  if (evt.personId) {
    const person = await folkGetPersonById(evt.personId);
    if (person) return buildLeadFromFolkPerson(person);
  }
  if (evt.toNumber) {
    const person = await folkFindPersonByPhone(evt.toNumber);
    if (person) return buildLeadFromFolkPerson(person);
  }
  return null;
}

export async function handleRetellCallEvent(
  evt: RetellCallEvent,
  deps: RetellWebhookDeps,
  now: Date = new Date()
): Promise<{ handled: boolean; reason?: string; disposition?: string; w1?: W1StagingRecord }> {
  if (evt.event !== "call_analyzed" && evt.event !== "call_ended") {
    return { handled: false, reason: "event_ignored" };
  }
  const disposition = effectiveDisposition(evt);
  if (!disposition || !DISPOSITIONS.has(disposition)) {
    emitShadowLog({
      source: "retell-webhook",
      action: "call_outcome_missing_disposition",
      detail: { callId: evt.callId ?? null, event: evt.event },
    });
    return { handled: false, reason: "no_disposition" };
  }
  const lead = await deps.resolveLead(evt);
  if (!lead) {
    emitShadowLog({
      source: "retell-webhook",
      action: "call_outcome_unresolved_lead",
      detail: { callId: evt.callId ?? null, toNumber: evt.toNumber ?? null },
    });
    return { handled: false, reason: "lead_not_found" };
  }

  const result = transitionForCallOutcome(
    lead,
    { disposition: disposition as CallDisposition, label: disposition },
    now
  );
  const fields: Record<string, unknown> = { ...result.folkFields };
  const noteParts = [result.note];
  // W1 MERGE: the call summary lands on this same §6.6 note. W1 never
  // writes a second note; its remaining steps (task + draft) run after
  // this one is written — see lib/outbound-w1.ts.
  if (evt.callSummary) noteParts.push(`Summary: ${evt.callSummary}`);
  // The agent's remaining post-call fields land on the same §6.6 note
  // so Bethany sees the full outcome in one place.
  if (evt.booked !== undefined) noteParts.push(`Booked: ${evt.booked ? "yes" : "no"}`);
  if (evt.handoffRequested) noteParts.push("Handoff requested: yes");
  if (evt.optoutDetected) noteParts.push("Opt-out detected in call analysis: yes");
  if (evt.callbackPreference) noteParts.push(`Callback preference: ${evt.callbackPreference}`);
  if (evt.leadNotesForBethany) noteParts.push(`Notes for Bethany: ${evt.leadNotesForBethany}`);
  if (evt.recordingUrl) noteParts.push(`Recording: ${evt.recordingUrl}`);
  if (evt.transcript) {
    const clean = evt.transcript.replace(/\s+/g, " ").trim();
    noteParts.push(`Transcript (first 500 chars): ${clean.slice(0, 500)}`);
  }
  if (deps.w1 && evt.event === "call_analyzed") {
    noteParts.push(
      "W1 Loop Closer: follow-up task + draft staging recorded for this call (draft-only worker; nothing was sent)."
    );
  }
  await deps.writer.updateWorkflowFields(lead.personId, fields);
  const noteId = await deps.writer.createNoteWithId(lead.personId, noteParts.join("\n"));
  emitShadowLog({
    source: "retell-webhook",
    personId: lead.personId,
    action: "call_outcome_applied",
    detail: {
      disposition,
      stopped: Boolean(result.transition),
      urgent: result.transition?.urgent ?? false,
    },
  });

  // W1 staging runs only on call_analyzed (the Python consumer ignores
  // call_ended before the register; the sequence outcome above still
  // applies to both, as before the merge).
  let w1: W1StagingRecord | undefined;
  if (deps.w1 && evt.event === "call_analyzed") {
    w1 = await stageW1FollowUp(evt, lead, disposition, noteId, deps.w1, now);
  }
  return { handled: true, disposition, ...(w1 ? { w1 } : {}) };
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

  if (process.env.RETELL_API_KEY) {
    if (!verifyRetellSignature(rawBody, event.headers["x-retell-signature"])) {
      console.log("[outbound-retell-webhook] rejected unverified delivery");
      return { statusCode: 401, body: JSON.stringify({ ok: false, error: "bad_signature" }) };
    }
  } else {
    console.log("[outbound-retell-webhook] RETELL_API_KEY unset — signature NOT verified (shadow posture)");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ ok: false }) };
  }

  const evt = parseRetellCallEvent(payload);
  if (!evt) {
    return { statusCode: 200, body: JSON.stringify({ ok: true, ignored: "not_a_call_event" }) };
  }

  const writer = createOutboundWriter();
  const result = await handleRetellCallEvent(evt, {
    resolveLead: defaultResolveRetellLead,
    writer,
    // W1 staging rides the same writer (shadow-logging until
    // OUTBOUND_LIVE) and the shadow draft stager: no Gmail path exists
    // in this tree yet, so drafts are recorded, never created, until
    // the on-switch provisions one. See lib/outbound-w1.ts.
    w1: {
      writer,
      stageDraft: createShadowDraftStager(),
      expectedAgentId: process.env.RETELL_AGENT_ID || undefined,
    },
  });

  return {
    statusCode: 200,
    body: JSON.stringify({ ok: true, shadow: !outboundLiveEnabled(), ...result }),
  };
};
