// Outbound follow-up workflow — Quo (formerly OpenPhone) SMS client.
//
// The text leg rides RIG's existing Quo account from the published
// number (216) 284-3615 (spec §5.1/§5.3): automated SMS via Quo's API
// at $0.01/segment on the already-registered A2P campaign. Replies land
// in the shared Quo inbox Bethany already works; reply detection (Quo
// webhook → outbound-quo-webhook.ts) stops the sequence.
//
// SHADOW MODE (outbound-mode.ts): unless OUTBOUND_LIVE === "true",
// quoSendSms NEVER calls the API — it emits a structured shadow-log
// entry describing the exact send that would have happened and returns
// ok. There is no code path in phase 3a that can text a real person.
//
// Config (Netlify env, phase 3b): QUO_API_KEY. The sending number
// defaults to the published line and can be overridden with
// QUO_FROM_NUMBER only for testing — production sends from
// (216) 284-3615, full stop.

import { emitShadowLog, outboundLiveEnabled } from "./outbound-mode";
import { RIG_PUBLISHED_NUMBER_E164 } from "./outbound-scripts";

export const QUO_API_BASE = "https://api.openphone.com/v1";

export function quoFromNumber(): string {
  return process.env.QUO_FROM_NUMBER ?? RIG_PUBLISHED_NUMBER_E164;
}

export function quoConfigured(): boolean {
  return Boolean(process.env.QUO_API_KEY);
}

export type QuoSendResult = {
  ok: boolean;
  shadow: boolean;
  messageId?: string;
  error?: string;
};

export async function quoSendSms(input: {
  to: string;
  body: string;
  personId?: string;
  step?: string;
}): Promise<QuoSendResult> {
  const from = quoFromNumber();

  if (!outboundLiveEnabled()) {
    emitShadowLog({
      source: "quo",
      personId: input.personId,
      action: "sms_would_send",
      detail: { from, to: input.to, step: input.step ?? null, body: input.body },
    });
    return { ok: true, shadow: true, messageId: "shadow" };
  }

  const apiKey = process.env.QUO_API_KEY;
  if (!apiKey) return { ok: false, shadow: false, error: "QUO_API_KEY is not configured" };
  if (!input.to) return { ok: false, shadow: false, error: "recipient phone is missing" };

  try {
    const res = await fetch(`${QUO_API_BASE}/messages`, {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [input.to], content: input.body }),
    });
    if (!res.ok) {
      return { ok: false, shadow: false, error: `Quo API returned ${res.status}` };
    }
    const payload = (await res.json()) as { data?: { id?: string } };
    return { ok: true, shadow: false, messageId: payload.data?.id };
  } catch (err) {
    return { ok: false, shadow: false, error: err instanceof Error ? err.message : "Quo send failed" };
  }
}

/** Parse a Quo (OpenPhone) inbound-message webhook payload into the
 * shape the stop-rule processor needs. Defensive by design — returns
 * null for anything that isn't an incoming message. */
export type QuoInboundMessage = {
  from: string;
  to: string;
  body: string;
  messageId?: string;
};

export function parseQuoInbound(payload: unknown): QuoInboundMessage | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  const data = (root.data ?? {}) as Record<string, unknown>;
  const object = (data.object ?? data) as Record<string, unknown>;
  const direction = typeof object.direction === "string" ? object.direction : "";
  const type = typeof root.type === "string" ? root.type : "";
  if (direction && direction !== "incoming") return null;
  if (type && !type.includes("message.received")) return null;
  const from = typeof object.from === "string" ? object.from : "";
  const toList = Array.isArray(object.to) ? object.to : [];
  const to = typeof toList[0] === "string" ? toList[0] : typeof object.to === "string" ? object.to : "";
  const body = typeof object.body === "string" ? object.body : typeof object.content === "string" ? object.content : "";
  if (!from || !body) return null;
  return {
    from,
    to,
    body,
    messageId: typeof object.id === "string" ? object.id : undefined,
  };
}
