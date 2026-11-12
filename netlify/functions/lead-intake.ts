import type { Handler } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";
import { outboundLiveEnabled } from "./lib/outbound-mode";
import { retellConfigured } from "./lib/outbound-retell";
import { parseIntakePayload, processIntakeLead } from "./lib/outbound-intake";

// Source-agnostic lead intake — the outbound trigger endpoint.
//
// Any inbound channel that collected a person's own submission WITH
// consent can POST a lead here: social/ad lead forms (Meta Lead Ads
// plumbing posts here once connected), internet lead pages such as
// the neighborhood program, mail-QR landing flows, and paid vendor
// feeds. The website form does NOT post here — submit-lead calls the
// same processIntakeLead in-process as the "website" source.
//
// Auth: channels authenticate with the shared secret in the
// `x-lead-intake-secret` header (LEAD_INTAKE_SECRET). While that env
// var is unset the endpoint refuses all POSTs (503) — an intake that
// fires phone calls is never left unauthenticated by accident.
//
// Gates (lib/outbound-intake.ts): explicit consent, dialable phone,
// vendor name + opt-in attestation for vendor sources, Medicare line
// excluded from AI calls, and the call itself stays behind
// OUTBOUND_LIVE inside the Retell client (shadow-logged until HQ
// flips the flag — this endpoint never places a real call while the
// flag is unset).
//
// GET returns a health payload so the endpoint's existence and mode
// can be verified without submitting a lead.

const MAX_BODY_BYTES = 32_768;

function secretMatches(provided: string | undefined): boolean {
  const expected = process.env.LEAD_INTAKE_SECRET;
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === "GET") {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ok: true,
        function: "lead-intake",
        live: outboundLiveEnabled(),
        retellConfigured: retellConfigured(),
        intakeConfigured: Boolean(process.env.LEAD_INTAKE_SECRET),
      }),
    };
  }
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: { Allow: "GET, POST" }, body: "Method Not Allowed" };
  }

  if (!process.env.LEAD_INTAKE_SECRET) {
    return {
      statusCode: 503,
      body: JSON.stringify({ ok: false, error: "intake_not_configured" }),
    };
  }
  if (!secretMatches(event.headers["x-lead-intake-secret"])) {
    return { statusCode: 401, body: JSON.stringify({ ok: false, error: "unauthorized" }) };
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : event.body ?? "";
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return { statusCode: 413, body: JSON.stringify({ ok: false, error: "payload_too_large" }) };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: "invalid_json" }) };
  }

  const built = parseIntakePayload(payload);
  if (!built.ok) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: built.error }) };
  }

  try {
    const result = await processIntakeLead(built.lead);
    console.log("[lead-intake] lead processed", {
      source: built.lead.source,
      personId: result.personId,
      called: result.called,
      shadow: result.shadow,
      reason: result.reason ?? null,
    });
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true, ...result }),
    };
  } catch (err) {
    console.error("[lead-intake] processing failed", err);
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: "intake_processing_failed" }) };
  }
};
