// Outbound follow-up workflow — stop-rule processing (spec §1.3).
//
// The sequence stops PERMANENTLY the moment any of these lands: any
// substantive reply, a booking, a STOP/opt-out in any form, a wrong
// number, or a dead channel. This module is the pure logic: classify an
// inbound event, compute the Folk field transition + the §6.6 log note.
// The webhook handlers (outbound-quo-webhook.ts, outbound-retell-
// webhook.ts) resolve the lead and hand events here; the runner and
// the handlers apply the returned transition through the Folk writer.
//
// Revocation standard: STOP and every other reasonable revocation —
// including spoken on a call — is honored instantly across all channels
// and logged same-day (FCC 24-24, spec §6.2). A bare STOP is never
// replied to (Oct 22 rule).

import {
  localDateString,
  resolveLeadTimezone,
  type SequenceLead,
  type SequenceStatusValue,
} from "./outbound-engine";

export type StopReason =
  | "reply"
  | "optout"
  | "booked"
  | "wrong_number"
  | "call_engaged"
  | "human_handoff";

export type StopTransition = {
  reason: StopReason;
  /** New Folk "Sequence Status". */
  status: SequenceStatusValue;
  /** Folk custom-field writes for the Website Leads group. */
  folkFields: Record<string, unknown>;
  /** §6.6 same-day log note for the Folk record. */
  note: string;
  /** True when Bethany/Ron need same-day eyes (opt-out spoken on a
   * call, complaint-adjacent language, human handoff). */
  urgent: boolean;
  /** True when the phone number itself must be suppressed everywhere
   * (wrong number — spec §1.3.4). */
  suppressNumber: boolean;
};

// ---------------------------------------------------------------------------
// Inbound SMS classification
// ---------------------------------------------------------------------------

const OPTOUT_EXACT = new Set([
  "stop",
  "stopall",
  "unsubscribe",
  "cancel",
  "end",
  "quit",
]);

const OPTOUT_PHRASES = [
  "stop calling",
  "stop texting",
  "stop contacting",
  "please stop",
  "don't call",
  "do not call",
  "dont call",
  "remove me",
  "take me off",
  "delete my number",
  "never call",
  "no more calls",
  "no more texts",
  "leave me alone",
];

export type InboundSmsClass = "optout" | "wrong_number" | "reply";

export function classifyInboundSms(body: string): InboundSmsClass {
  const normalized = body.toLowerCase().replace(/\s+/g, " ").trim();
  const bare = normalized.replace(/[.!]+$/g, "").trim();
  if (OPTOUT_EXACT.has(bare)) return "optout";
  if (OPTOUT_PHRASES.some((phrase) => normalized.includes(phrase))) return "optout";
  if (normalized.includes("wrong number")) return "wrong_number";
  // Anything else — a question, a "not interested", a "call me at 3" —
  // is a substantive reply: automation stops and Bethany owns the
  // conversation (Oct 22 §4 starters are hers). Plain "not interested"
  // without revocation language is a reply, NOT an opt-out (§1.3.3's
  // opt-out example pairs it with "remove me").
  return "reply";
}

function stamp(now: Date): string {
  return now.toISOString();
}

function excerpt(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 200 ? `${clean.slice(0, 200)}…` : clean;
}

export function transitionForSmsReply(
  lead: SequenceLead,
  body: string,
  now: Date
): StopTransition {
  const cls = classifyInboundSms(body);
  const tz = resolveLeadTimezone(lead);
  if (cls === "optout") {
    return {
      reason: "optout",
      status: "Stopped - Opt-out",
      folkFields: {
        "Sequence Status": "Stopped - Opt-out",
        "Opt-out Flag": "Yes",
        "Opt-out Date": localDateString(now, tz),
      },
      note: `[outbound] ${stamp(now)} — sequence stopped (opt-out via text). Inbound: "${excerpt(body)}". Opt-out honored instantly across all channels; never reply to a bare STOP.`,
      urgent: false,
      suppressNumber: false,
    };
  }
  if (cls === "wrong_number") {
    return {
      reason: "wrong_number",
      status: "Stopped - Reply",
      folkFields: { "Sequence Status": "Stopped - Reply" },
      note: `[outbound] ${stamp(now)} — sequence stopped (wrong number reported). Inbound: "${excerpt(body)}". Number suppressed everywhere; apology starter is Bethany's (Oct 22 §4).`,
      urgent: false,
      suppressNumber: true,
    };
  }
  return {
    reason: "reply",
    status: "Stopped - Reply",
    folkFields: { "Sequence Status": "Stopped - Reply" },
    note: `[outbound] ${stamp(now)} — sequence stopped (lead replied). Inbound: "${excerpt(body)}". Bethany owns the conversation from here.`,
    urgent: false,
    suppressNumber: false,
  };
}

export function transitionForBooking(lead: SequenceLead, now: Date): StopTransition {
  void lead;
  return {
    reason: "booked",
    status: "Stopped - Booked",
    folkFields: { "Sequence Status": "Stopped - Booked" },
    note: `[outbound] ${stamp(now)} — sequence stopped (appointment booked). Bethany confirms; Folk stage move is hers.`,
    urgent: false,
    suppressNumber: false,
  };
}

// ---------------------------------------------------------------------------
// AI call outcomes (from Retell's post-call analysis, spec §2.2/§5.3.4)
// ---------------------------------------------------------------------------

export type CallDisposition =
  | "booked" // lead accepted and booked (or took the link with intent)
  | "engaged" // said anything beyond hello without booking — human owns it now
  | "optout" // "stop calling / don't call again / not interested, remove me"
  | "no_answer" // rang out, no voicemail (attempt 1) — sequence continues
  | "voicemail_left" // voicemail variant delivered (attempts 2–3) — continues
  | "wrong_number" // not the person / didn't submit — suppress + close
  | "human_requested"; // asked for a person — instant handoff trigger (§2.2)

export type CallOutcomeResult = {
  /** The Folk field writes (always includes Last Call Outcome). */
  folkFields: Record<string, unknown>;
  note: string;
  /** Set when the outcome stops the sequence. */
  transition?: StopTransition;
};

export function transitionForCallOutcome(
  lead: SequenceLead,
  outcome: { disposition: CallDisposition; label?: string },
  now: Date
): CallOutcomeResult {
  const tz = resolveLeadTimezone(lead);
  const label = outcome.label ?? outcome.disposition;
  const baseFields: Record<string, unknown> = { "Last Call Outcome": label };
  const at = stamp(now);

  switch (outcome.disposition) {
    case "no_answer":
      return {
        folkFields: baseFields,
        note: `[outbound] ${at} — AI call outcome: no answer. Sequence continues.`,
      };
    case "voicemail_left":
      return {
        folkFields: baseFields,
        note: `[outbound] ${at} — AI call outcome: voicemail left (§2.3 variant; callback number is the published (216) 284-3615). Sequence continues.`,
      };
    case "booked": {
      const t = transitionForBooking(lead, now);
      return {
        folkFields: { ...baseFields, ...t.folkFields },
        note: `[outbound] ${at} — AI call outcome: booked. ${t.note}`,
        transition: t,
      };
    }
    case "engaged":
      return {
        folkFields: { ...baseFields, "Sequence Status": "Stopped - Reply" },
        note: `[outbound] ${at} — AI call outcome: lead engaged beyond hello without booking. Sequence stopped; Bethany owns the follow-up (§1.3.1).`,
        transition: {
          reason: "call_engaged",
          status: "Stopped - Reply",
          folkFields: { "Sequence Status": "Stopped - Reply" },
          note: "",
          urgent: false,
          suppressNumber: false,
        },
      };
    case "human_requested":
      return {
        folkFields: { ...baseFields, "Sequence Status": "Stopped - Reply" },
        note: `[outbound] ${at} — AI call outcome: lead asked for a human. Sequence stopped; handoff per §2.2 (warm transfer in hours / same-day callback task). Flagged for Bethany.`,
        transition: {
          reason: "human_handoff",
          status: "Stopped - Reply",
          folkFields: { "Sequence Status": "Stopped - Reply" },
          note: "",
          urgent: true,
          suppressNumber: false,
        },
      };
    case "optout":
      return {
        folkFields: {
          ...baseFields,
          "Sequence Status": "Stopped - Opt-out",
          "Opt-out Flag": "Yes",
          "Opt-out Date": localDateString(now, tz),
        },
        note: `[outbound] ${at} — AI call outcome: verbal revocation on the call. Opt-out honored instantly across all channels and flagged for Bethany's same-day review (§1.3.3).`,
        transition: {
          reason: "optout",
          status: "Stopped - Opt-out",
          folkFields: {
            "Sequence Status": "Stopped - Opt-out",
            "Opt-out Flag": "Yes",
            "Opt-out Date": localDateString(now, tz),
          },
          note: "",
          urgent: true,
          suppressNumber: false,
        },
      };
    case "wrong_number":
      return {
        folkFields: { ...baseFields, "Sequence Status": "Stopped - Reply" },
        note: `[outbound] ${at} — AI call outcome: wrong number / didn't submit. Number suppressed everywhere; record closed (§1.3.4).`,
        transition: {
          reason: "wrong_number",
          status: "Stopped - Reply",
          folkFields: { "Sequence Status": "Stopped - Reply" },
          note: "",
          urgent: false,
          suppressNumber: true,
        },
      };
  }
}

/** Apply a stop transition to the engine's lead view (used by the
 * runner and the webhook handlers so Folk state and engine state can
 * never drift apart in a simulated run). */
export function applyTransitionToLead(lead: SequenceLead, t: StopTransition): SequenceLead {
  const next: SequenceLead = { ...lead, status: t.status };
  if (t.folkFields["Opt-out Flag"] === "Yes") next.optoutFlag = "Yes";
  if (typeof t.folkFields["Opt-out Date"] === "string") {
    next.optoutDate = t.folkFields["Opt-out Date"] as string;
  }
  return next;
}
