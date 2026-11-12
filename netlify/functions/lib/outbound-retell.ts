// Outbound follow-up workflow — Retell AI call client (STUB, phase 3a).
//
// The call leg (spec §5.3): a Retell agent built on the §2.2 script
// dials from the dedicated second 216 number; the published
// (216) 284-3615 is always the callback number named in the script and
// the warm-transfer target. Ron's Retell account does not exist yet —
// provisioning is a phase-3b step — so this client is an interface +
// request shape only.
//
// SHADOW MODE (outbound-mode.ts): unless OUTBOUND_LIVE === "true",
// retellCreateCall NEVER calls the API — it emits a structured
// shadow-log entry describing the exact call that would have been
// placed. Even in live mode it refuses to run until RETELL_API_KEY,
// RETELL_AGENT_ID and RETELL_FROM_NUMBER are all configured.
//
// Config (Netlify env, phase 3b): RETELL_API_KEY, RETELL_AGENT_ID,
// RETELL_FROM_NUMBER (the dedicated dialer number, E.164).

import { createHmac, timingSafeEqual } from "node:crypto";
import { emitShadowLog, outboundLiveEnabled } from "./outbound-mode";
import { RIG_PUBLISHED_NUMBER_E164 } from "./outbound-scripts";

export const RETELL_API_BASE = "https://api.retellai.com/v2";

/** Warm transfer always lands on the published line, where Sona/Bethany
 * answer (§2.2 handoff table, §5.1 mitigations). */
export const WARM_TRANSFER_NUMBER = RIG_PUBLISHED_NUMBER_E164;

export function retellConfigured(): boolean {
  return Boolean(
    process.env.RETELL_API_KEY && process.env.RETELL_AGENT_ID && process.env.RETELL_FROM_NUMBER
  );
}

export type RetellCallResult = {
  ok: boolean;
  shadow: boolean;
  callId?: string;
  error?: string;
};

export async function retellCreateCall(input: {
  toNumber: string;
  personId: string;
  step: string;
  attempt: number;
  /** Voicemail variant (§2.3) is armed on attempts 2–3 only. */
  voicemailAllowed: boolean;
  firstName?: string;
  line?: string;
}): Promise<RetellCallResult> {
  const requestShape = {
    from_number: process.env.RETELL_FROM_NUMBER ?? null,
    to_number: input.toNumber,
    agent_id: process.env.RETELL_AGENT_ID ?? null,
    metadata: {
      folk_person_id: input.personId,
      sequence_step: input.step,
      attempt: input.attempt,
      voicemail_allowed: input.voicemailAllowed,
      // Agent-level behavior the §2.2 script depends on, recorded here
      // so the phase-3b agent build has one checklist: warm transfer to
      // the published line, recording ON (disclosed in the opener),
      // post-call analysis fields feeding the Folk log (§5.3.4).
      warm_transfer_number: WARM_TRANSFER_NUMBER,
      recording_enabled: true,
    },
    retell_llm_dynamic_variables: {
      first_name: input.firstName ?? "",
      line: input.line ?? "",
    },
  };

  if (!outboundLiveEnabled()) {
    emitShadowLog({
      source: "retell",
      personId: input.personId,
      action: "call_would_place",
      detail: { ...requestShape },
    });
    return { ok: true, shadow: true, callId: "shadow" };
  }

  if (!retellConfigured()) {
    return {
      ok: false,
      shadow: false,
      error: "Retell is not configured (RETELL_API_KEY / RETELL_AGENT_ID / RETELL_FROM_NUMBER)",
    };
  }
  if (!input.toNumber) return { ok: false, shadow: false, error: "recipient phone is missing" };

  try {
    const res = await fetch(`${RETELL_API_BASE}/create-phone-call`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RETELL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestShape),
    });
    if (!res.ok) {
      return { ok: false, shadow: false, error: `Retell API returned ${res.status}` };
    }
    const payload = (await res.json()) as { call_id?: string };
    return { ok: true, shadow: false, callId: payload.call_id };
  } catch (err) {
    return { ok: false, shadow: false, error: err instanceof Error ? err.message : "Retell call failed" };
  }
}

/** Retell signs webhooks with an HMAC-SHA256 of the raw body keyed by
 * the account API key, delivered hex-encoded in `x-retell-signature`. */
export function verifyRetellSignature(rawBody: string, signature: string | undefined): boolean {
  const apiKey = process.env.RETELL_API_KEY;
  if (!apiKey || !signature) return false;
  const expected = createHmac("sha256", apiKey).update(rawBody).digest("hex");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Parse a Retell call_ended / call_analyzed webhook payload. The
 * disposition comes from the agent's post-call analysis custom field
 * (`disposition`) — the phase-3b agent build must emit exactly the
 * CallDisposition vocabulary from outbound-stops.ts. */
export type RetellCallEvent = {
  event: string;
  callId?: string;
  toNumber?: string;
  fromNumber?: string;
  personId?: string;
  disposition?: string;
  transcript?: string;
  recordingUrl?: string;
};

export function parseRetellCallEvent(payload: unknown): RetellCallEvent | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  const event = typeof root.event === "string" ? root.event : "";
  if (!event.startsWith("call_")) return null;
  const call = (root.call ?? {}) as Record<string, unknown>;
  const metadata = (call.metadata ?? {}) as Record<string, unknown>;
  const analysis = (call.call_analysis ?? {}) as Record<string, unknown>;
  const custom = (analysis.custom_analysis_data ?? {}) as Record<string, unknown>;
  return {
    event,
    callId: typeof call.call_id === "string" ? call.call_id : undefined,
    toNumber: typeof call.to_number === "string" ? call.to_number : undefined,
    fromNumber: typeof call.from_number === "string" ? call.from_number : undefined,
    personId: typeof metadata.folk_person_id === "string" ? metadata.folk_person_id : undefined,
    disposition: typeof custom.disposition === "string" ? custom.disposition : undefined,
    transcript: typeof call.transcript === "string" ? call.transcript : undefined,
    recordingUrl: typeof call.recording_url === "string" ? call.recording_url : undefined,
  };
}
