// Outbound follow-up workflow — the stamped SMS scripts, verbatim.
//
// Source of truth: rig-sms-followup-scripts-2026-10-22.md (master §2,
// Annuity Checkup variant §3), carried into spec
// rig-outbound-followup-workflow-spec-2026-11-07.md §2.1, plus the
// day-10 close-out from spec §2.1 [UPGRADE]. All six were stamped by Ron
// on 2026-11-12 (rig-outbound-six-stamps-packet-2026-11-12.md),
// including Stamp 3 (day-10 close-out IN) and the Tier A [concern]
// callback line (IN).
//
// Do not edit a word of these strings without a new stamp — the tests
// pin them character-for-character against the Oct 22 file.
//
// Tokens: [first name], [line], [concern], [best time]. A text never
// fires with an empty token (Oct 22 rule, spec §2.1): renderScript
// reports every unresolved token and the engine holds the lead for
// Bethany instead of sending.

export const RIG_PUBLISHED_NUMBER_DISPLAY = "(216) 284-3615";
export const RIG_PUBLISHED_NUMBER_E164 = "+12162843615";

export type ScriptId =
  | "text1"
  | "nudge2"
  | "nudge3"
  | "final"
  | "closeout"
  | "annuity_text1"
  | "annuity_nudge2"
  | "annuity_final";

export const SMS_SCRIPTS: Record<ScriptId, string> = {
  // Oct 22 §2 — master sequence (quote-worksheet leads).
  text1:
    "hi [first name], it's Bethany at Reserve Investment Group - you just sent in our [line] worksheet. want me to grab you a time for a free intro call to walk through it? Reply STOP to end",
  nudge2:
    "hi [first name], Bethany again - no rush. your [line] worksheet is still here when you're ready. want a quick call this week - morning or afternoon?",
  nudge3:
    "hi [first name], Bethany at RIG - most folks who run the [line] worksheet have one question they want answered. want to talk yours through? about 15 min",
  final:
    "hi [first name], last note from me - I'll close out your [line] worksheet for now, but it's saved if you want it later. just reply here anytime and I'll pull it back up. - Bethany, Reserve Investment Group",
  // Spec §2.1 [UPGRADE] — day-10 close-out, stamped IN 2026-11-12.
  closeout:
    "hi [first name], Bethany at Reserve Investment Group - closing the loop on your [line] worksheet. no more notes from me after this. the door stays open: reply anytime and I'll pick it right back up. Reply STOP to end",
  // Oct 22 §3 — Annuity Owner's Checkup variant (Tier A/B only).
  annuity_text1:
    "hi [first name], it's Bethany with Reserve Investment Group - you asked for the Annuity Owner's Checkup and finished the application, thank you. I just need 2 min to confirm a couple things and get you on the calendar. is now okay, or is [best time] better? Reply STOP to end",
  annuity_nudge2:
    "hi [first name], Bethany again - your checkup is already prepped on our end, we just need the quick confirmation call to lock your time. does [best time] still work, or want me to send a couple options?",
  annuity_final:
    "hi [first name], last note from me - I'll keep your checkup file open a little longer, but I don't want to keep nudging you. if you want the free review, just reply here and I'll grab you a time. sometimes the answer is keep what you have, and that's fine too. - Bethany",
};

/** Tier A addition to Annuity Text 1 (Oct 22 §3 option, stamped IN
 * 2026-11-12): inserted just before the closing "Reply STOP to end". */
export const ANNUITY_TIER_A_CONCERN_SENTENCE =
  "you flagged [concern] as the big question, so we'll start there.";

export type ScriptTokenValues = {
  firstName?: string;
  line?: string;
  concern?: string;
  bestTime?: string;
  /** Annuity Checkup tier — only Tier A gets the [concern] callback. */
  tier?: "A" | "B" | "C";
};

export type RenderedScript = {
  body: string;
  /** Token literals (e.g. "[concern]") that had no value. Non-empty =
   * the text must NOT fire; the lead is held for Bethany (spec §2.1). */
  missingTokens: string[];
};

const TOKEN_VALUES: Array<{ token: string; pick: (v: ScriptTokenValues) => string | undefined }> = [
  { token: "[first name]", pick: (v) => v.firstName },
  { token: "[line]", pick: (v) => v.line },
  { token: "[concern]", pick: (v) => v.concern },
  { token: "[best time]", pick: (v) => v.bestTime },
];

function fillTokens(template: string, values: ScriptTokenValues): RenderedScript {
  let body = template;
  const missingTokens: string[] = [];
  for (const { token, pick } of TOKEN_VALUES) {
    if (!body.includes(token)) continue;
    const value = pick(values)?.trim();
    if (!value) {
      if (!missingTokens.includes(token)) missingTokens.push(token);
      continue;
    }
    body = body.split(token).join(value);
  }
  // Belt and braces: any bracketed token left standing counts as missing.
  for (const leftover of body.match(/\[[^\]]+\]/g) ?? []) {
    if (!missingTokens.includes(leftover)) missingTokens.push(leftover);
  }
  return { body, missingTokens };
}

export function renderScript(scriptId: ScriptId, values: ScriptTokenValues): RenderedScript {
  let body = SMS_SCRIPTS[scriptId];

  if (scriptId === "annuity_text1" && values.tier === "A") {
    body = body.replace(
      " Reply STOP to end",
      ` ${ANNUITY_TIER_A_CONCERN_SENTENCE} Reply STOP to end`
    );
  }

  return fillTokens(body, values);
}

// ---------------------------------------------------------------------------
// AI call spoken scripts (spec §2.2 opener, §2.3 voicemail). These are
// the Retell agent's words — the agent build itself is phase 3b, but the
// texts live here so the stamped wording has exactly one home.
// ---------------------------------------------------------------------------

/** Spec §2.2 opener — AI disclosure in the first breath, non-negotiable. */
export const AI_CALL_OPENER =
  "Hi, is this [first name]? … This is an automated call from Reserve Investment Group — I'm an AI assistant calling on behalf of Bethany's team, and this call is recorded. You just filled out our [line] worksheet a few minutes ago, and I'm calling to see if you'd like a free intro call to walk through it. It takes about fifteen minutes, and there's no cost and no obligation. Would you like me to set that up?";

/** Spec §2.2 graceful close (any no). */
export const AI_CALL_GRACEFUL_CLOSE =
  "No problem at all, [first name]. I'll close this out on our end and you won't get more calls about it. If anything changes, our number is (216) 284-3615. Thanks for your time.";

/** Spec §2.3 voicemail — attempts 2 and 3 only, never attempt 1. The
 * callback number is the published Quo line, never the dialer number. */
export const VOICEMAIL_SCRIPT =
  "Hi [first name], this is an automated message from Reserve Investment Group, following up on the [line] worksheet you sent in. No rush at all — call us back at (216) 284-3615 whenever it suits you, or just reply to our text. Thanks.";

/** Spec §2.3 — appended on the final call attempt only. */
export const VOICEMAIL_FINAL_ADDITION =
  "This is our last try — your worksheet stays saved if you want it later.";

export function renderVoicemail(values: ScriptTokenValues, finalAttempt: boolean): RenderedScript {
  const { body, missingTokens } = fillTokens(VOICEMAIL_SCRIPT, values);
  return {
    body: finalAttempt ? `${body} ${VOICEMAIL_FINAL_ADDITION}` : body,
    missingTokens,
  };
}
