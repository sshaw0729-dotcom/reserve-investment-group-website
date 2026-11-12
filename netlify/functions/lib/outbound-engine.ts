// Outbound follow-up workflow — the sequence engine.
//
// Pure and deterministic: given a lead's engine view + a clock instant,
// decide the single next action. No I/O, no env reads — the runner
// (outbound-runner.ts) executes decisions, the clients send, the Folk
// writer persists. Spec: rig-outbound-followup-workflow-spec-2026-11-07.md
// §1 (touch map, cadence, stop rules, caps), §5.3, §6.4–6.5.
//
// Hard gates, checked before EVERY action, in this order:
//   1. Line = Medicare → the engine never touches the record (§6.5:
//      text + human path only; the AI caller never sees the record).
//   2. Opt-out Flag = Yes → never touched again (§1.3.3).
//   3. Sequence Status is a Stopped-* or Complete state → no action.
//   4. Consent Status ≠ Granted, or no consent timestamp → no automated
//      touch, ever (§1.1); the record routes to Bethany manually.
//   5. Annuity Checkup cadence runs Tier A/B only — Tier C never
//      enters (Oct 22 §3); a missing tier is treated as ineligible.
//   6. Attempt caps (§1.3), the 8 AM–9 PM called-party window (§1.1),
//      the same-hour guard and the one-call-per-day cap (§1.3).
//   7. A text with an unresolved token is HELD for Bethany, never
//      sent (§2.1).
//
// CAPS NOTE (§1.3 vs Stamp 3): §1.3's "max 4 texts / max 7 touches"
// was written for the Oct 22 cadence, before the day-10 close-out
// existed. Ron stamped the close-out IN on 2026-11-12, which makes the
// stamped §1.2 cadence 5 texts / 3 calls / 8 touches for the master
// sequence. The stamped cadence governs; the caps below still bind as
// anti-runaway guards at exactly the stamped cadence's own counts, so
// no state corruption can push a lead past them.

import { renderScript, type ScriptId } from "./outbound-scripts";

export type SequenceStatusValue =
  | "Active"
  | "Stopped - Booked"
  | "Stopped - Reply"
  | "Stopped - Opt-out"
  | "Complete";

export type CadenceId = "master" | "annuity";

export type StepId =
  | "text1"
  | "call1"
  | "text2"
  | "call2"
  | "text3"
  | "call3"
  | "text4"
  | "closeout"
  | "atext1"
  | "acall1"
  | "atext2"
  | "acall2"
  | "atext3";

/** The engine's view of one Website Leads record. Field names mirror
 * the Folk §6.4 fields; runtime state (stepSentAt, currentStep) maps to
 * Folk "Sequence Step" + the §6.6 note log in the phase-3b wiring. */
export type SequenceLead = {
  personId: string;
  firstName?: string;
  phone?: string;
  email?: string;
  /** Folk "Line" — the exact values submit-lead.ts resolveLine writes. */
  line: string;
  consentStatus?: string;
  consentTimestamp?: string;
  /** Folk "Sequence Status"; empty/unset = not yet started = Active. */
  status?: string;
  /** Index of the NEXT cadence step to fire (0 = nothing sent yet). */
  currentStep: number;
  optoutFlag?: string;
  optoutDate?: string;
  /** ISO timestamp of the form submit — the sequence epoch. */
  submittedAt: string;
  /** IANA timezone; resolved from the phone's area code when unset. */
  timezone?: string;
  /** Annuity Checkup tier (blueprint §4 scoring in submit-lead.ts). */
  tier?: "A" | "B" | "C";
  concern?: string;
  bestTime?: string;
  /** ISO timestamp per fired step — the cadence's memory. */
  stepSentAt: Partial<Record<StepId, string>>;
  lastCallOutcome?: string;
};

// ---------------------------------------------------------------------------
// Cadence tables (spec §1.2; Annuity variant per Oct 22 §3 + spec §1.2)
// ---------------------------------------------------------------------------

type DueRule =
  | { type: "at_submit" }
  | { type: "after_step"; step: StepId; minutes: number }
  | { type: "day_offset"; days: number }
  | { type: "business_day_offset"; days: number };

export type CadenceStep = {
  id: StepId;
  kind: "text" | "call";
  scriptId?: ScriptId;
  due: DueRule;
};

export const MASTER_CADENCE: CadenceStep[] = [
  { id: "text1", kind: "text", scriptId: "text1", due: { type: "at_submit" } },
  { id: "call1", kind: "call", due: { type: "after_step", step: "text1", minutes: 5 } },
  { id: "text2", kind: "text", scriptId: "nudge2", due: { type: "day_offset", days: 1 } },
  { id: "call2", kind: "call", due: { type: "day_offset", days: 2 } },
  // Nudge 3 is specced "day 3–4" — the engine fires on day 3.
  { id: "text3", kind: "text", scriptId: "nudge3", due: { type: "day_offset", days: 3 } },
  { id: "call3", kind: "call", due: { type: "day_offset", days: 5 } },
  { id: "text4", kind: "text", scriptId: "final", due: { type: "day_offset", days: 7 } },
  { id: "closeout", kind: "text", scriptId: "closeout", due: { type: "day_offset", days: 10 } },
];

export const ANNUITY_CADENCE: CadenceStep[] = [
  // Text 1 fires at submit: that lands "within 1 business day" (Oct 22
  // §3) with room to spare, and the §1.2 [UPGRADE] inserts the AI call
  // ~5 minutes after it — a business-day-1 delay would make the minute-5
  // call meaningless.
  { id: "atext1", kind: "text", scriptId: "annuity_text1", due: { type: "at_submit" } },
  { id: "acall1", kind: "call", due: { type: "after_step", step: "atext1", minutes: 5 } },
  { id: "atext2", kind: "text", scriptId: "annuity_nudge2", due: { type: "business_day_offset", days: 2 } },
  // "One retry on day 3" (spec §1.2) — counted in business days like the
  // rest of the annuity cadence (Oct 22 §5 stamp item 3).
  { id: "acall2", kind: "call", due: { type: "business_day_offset", days: 3 } },
  { id: "atext3", kind: "text", scriptId: "annuity_final", due: { type: "business_day_offset", days: 5 } },
];

export function cadenceFor(lead: SequenceLead): { id: CadenceId; steps: CadenceStep[] } {
  return lead.line === "annuity checkup"
    ? { id: "annuity", steps: ANNUITY_CADENCE }
    : { id: "master", steps: MASTER_CADENCE };
}

const MAX_CALLS = 3;
/** Anti-runaway ceilings at the stamped cadences' own counts (see the
 * caps note at the top of this file). */
const MAX_TEXTS: Record<CadenceId, number> = { master: 5, annuity: 3 };

// ---------------------------------------------------------------------------
// Called-party timezone + window helpers (spec §1.1: default ET; a
// non-ET area code shifts the window to that timezone)
// ---------------------------------------------------------------------------

const AREA_CODE_TIMEZONES: Record<string, string> = {
  // Eastern (incl. all Ohio codes)
  "202": "America/New_York", "212": "America/New_York", "216": "America/New_York",
  "220": "America/New_York", "234": "America/New_York", "240": "America/New_York",
  "301": "America/New_York", "302": "America/New_York", "304": "America/New_York",
  "305": "America/New_York", "315": "America/New_York", "330": "America/New_York",
  "347": "America/New_York", "380": "America/New_York", "386": "America/New_York",
  "401": "America/New_York", "404": "America/New_York", "407": "America/New_York",
  "410": "America/New_York", "412": "America/New_York", "413": "America/New_York",
  "419": "America/New_York", "434": "America/New_York", "440": "America/New_York",
  "443": "America/New_York", "470": "America/New_York", "478": "America/New_York",
  "484": "America/New_York", "502": "America/New_York", "508": "America/New_York",
  "513": "America/New_York", "516": "America/New_York", "518": "America/New_York",
  "540": "America/New_York", "561": "America/New_York", "567": "America/New_York",
  "570": "America/New_York", "571": "America/New_York", "585": "America/New_York",
  "603": "America/New_York", "607": "America/New_York", "609": "America/New_York",
  "610": "America/New_York", "614": "America/New_York", "616": "America/Detroit",
  "617": "America/New_York", "631": "America/New_York", "646": "America/New_York",
  "678": "America/New_York", "703": "America/New_York", "706": "America/New_York",
  "716": "America/New_York", "718": "America/New_York", "724": "America/New_York",
  "727": "America/New_York", "732": "America/New_York", "734": "America/Detroit",
  "740": "America/New_York", "754": "America/New_York", "757": "America/New_York",
  "762": "America/New_York", "770": "America/New_York", "772": "America/New_York",
  "774": "America/New_York", "781": "America/New_York", "786": "America/New_York",
  "802": "America/New_York", "803": "America/New_York", "804": "America/New_York",
  "810": "America/Detroit", "813": "America/New_York", "828": "America/New_York",
  "843": "America/New_York", "845": "America/New_York", "848": "America/New_York",
  "850": "America/New_York", "856": "America/New_York", "857": "America/New_York",
  "859": "America/New_York", "860": "America/New_York", "862": "America/New_York",
  "863": "America/New_York", "864": "America/New_York", "865": "America/New_York",
  "878": "America/New_York", "904": "America/New_York", "908": "America/New_York",
  "910": "America/New_York", "912": "America/New_York", "914": "America/New_York",
  "917": "America/New_York", "919": "America/New_York", "929": "America/New_York",
  "931": "America/Chicago", "937": "America/New_York", "941": "America/New_York",
  "947": "America/Detroit", "954": "America/New_York", "959": "America/New_York",
  "973": "America/New_York", "978": "America/New_York", "980": "America/New_York",
  "984": "America/New_York", "989": "America/Detroit",
  // Central
  "205": "America/Chicago", "217": "America/Chicago", "224": "America/Chicago",
  "225": "America/Chicago", "228": "America/Chicago", "251": "America/Chicago",
  "254": "America/Chicago", "256": "America/Chicago", "262": "America/Chicago",
  "270": "America/Chicago", "281": "America/Chicago", "309": "America/Chicago",
  "312": "America/Chicago", "314": "America/Chicago", "316": "America/Chicago",
  "318": "America/Chicago", "319": "America/Chicago", "320": "America/Chicago",
  "325": "America/Chicago", "334": "America/Chicago", "337": "America/Chicago",
  "346": "America/Chicago", "361": "America/Chicago", "402": "America/Chicago",
  "405": "America/Chicago", "409": "America/Chicago", "414": "America/Chicago",
  "417": "America/Chicago", "430": "America/Chicago", "432": "America/Chicago",
  "458": "America/Chicago", "469": "America/Chicago", "479": "America/Chicago",
  "501": "America/Chicago", "504": "America/Chicago", "507": "America/Chicago",
  "512": "America/Chicago", "515": "America/Chicago", "531": "America/Chicago",
  "551": "America/Chicago", "563": "America/Chicago", "573": "America/Chicago",
  "580": "America/Chicago", "601": "America/Chicago", "605": "America/Chicago",
  "608": "America/Chicago", "612": "America/Chicago", "615": "America/Chicago",
  "618": "America/Chicago", "620": "America/Chicago", "630": "America/Chicago",
  "636": "America/Chicago", "641": "America/Chicago", "651": "America/Chicago",
  "660": "America/Chicago", "662": "America/Chicago", "682": "America/Chicago",
  "701": "America/Chicago", "708": "America/Chicago", "712": "America/Chicago",
  "713": "America/Chicago", "715": "America/Chicago", "726": "America/Chicago",
  "731": "America/Chicago", "737": "America/Chicago", "763": "America/Chicago",
  "773": "America/Chicago", "779": "America/Chicago", "785": "America/Chicago",
  "806": "America/Chicago", "815": "America/Chicago", "817": "America/Chicago",
  "830": "America/Chicago", "832": "America/Chicago", "847": "America/Chicago",
  "858": "America/Chicago", "870": "America/Chicago", "872": "America/Chicago",
  "901": "America/Chicago", "903": "America/Chicago", "913": "America/Chicago",
  "915": "America/Denver", "918": "America/Chicago", "920": "America/Chicago",
  "936": "America/Chicago", "940": "America/Chicago", "945": "America/Chicago",
  "956": "America/Chicago", "972": "America/Chicago", "979": "America/Chicago",
  "985": "America/Chicago",
  // Mountain
  "303": "America/Denver", "307": "America/Denver", "385": "America/Denver",
  "406": "America/Denver", "435": "America/Denver", "480": "America/Phoenix",
  "505": "America/Denver", "520": "America/Phoenix", "575": "America/Denver",
  "602": "America/Phoenix", "623": "America/Phoenix", "719": "America/Denver",
  "720": "America/Denver", "801": "America/Denver",
  "928": "America/Phoenix", "970": "America/Denver",
  // Pacific
  "206": "America/Los_Angeles", "209": "America/Los_Angeles", "213": "America/Los_Angeles",
  "253": "America/Los_Angeles", "279": "America/Los_Angeles", "310": "America/Los_Angeles",
  "323": "America/Los_Angeles", "341": "America/Los_Angeles", "360": "America/Los_Angeles",
  "408": "America/Los_Angeles", "415": "America/Los_Angeles", "424": "America/Los_Angeles",
  "425": "America/Los_Angeles", "442": "America/Los_Angeles",
  "503": "America/Los_Angeles", "509": "America/Los_Angeles", "510": "America/Los_Angeles",
  "530": "America/Los_Angeles", "541": "America/Los_Angeles", "559": "America/Los_Angeles",
  "562": "America/Los_Angeles", "564": "America/Los_Angeles", "619": "America/Los_Angeles",
  "626": "America/Los_Angeles", "628": "America/Los_Angeles", "650": "America/Los_Angeles",
  "657": "America/Los_Angeles", "661": "America/Los_Angeles", "669": "America/Los_Angeles",
  "707": "America/Los_Angeles", "714": "America/Los_Angeles", "747": "America/Los_Angeles",
  "760": "America/Los_Angeles", "764": "America/Los_Angeles", "775": "America/Los_Angeles",
  "805": "America/Los_Angeles", "818": "America/Los_Angeles", "831": "America/Los_Angeles",
  "840": "America/Los_Angeles", "909": "America/Los_Angeles",
  "916": "America/Los_Angeles", "925": "America/Los_Angeles", "949": "America/Los_Angeles",
  "951": "America/Los_Angeles",
  // Alaska / Hawaii
  "907": "America/Anchorage", "808": "Pacific/Honolulu",
};

export const DEFAULT_TIMEZONE = "America/New_York";

export function timezoneForPhone(phone?: string): string {
  if (!phone) return DEFAULT_TIMEZONE;
  const digits = phone.replace(/\D/g, "");
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  const area = national.slice(0, 3);
  return AREA_CODE_TIMEZONES[area] ?? DEFAULT_TIMEZONE;
}

export function resolveLeadTimezone(lead: SequenceLead): string {
  return lead.timezone ?? timezoneForPhone(lead.phone);
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();
function dtf(tz: string): Intl.DateTimeFormat {
  let fmt = dtfCache.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    dtfCache.set(tz, fmt);
  }
  return fmt;
}

function localParts(date: Date, tz: string): { ymd: string; hour: number; minute: number } {
  const parts = dtf(tz).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hourRaw = Number(get("hour"));
  const hour = hourRaw === 24 ? 0 : hourRaw;
  return {
    ymd: `${get("year")}-${get("month")}-${get("day")}`,
    hour,
    minute: Number(get("minute")),
  };
}

export function localDateString(date: Date, tz: string): string {
  return localParts(date, tz).ymd;
}

export function localHour(date: Date, tz: string): number {
  return localParts(date, tz).hour;
}

/** 8:00 AM – 9:00 PM called-party local (47 CFR 64.1200(c)(1), spec §1.1). */
export function withinSendWindow(date: Date, tz: string): boolean {
  const hour = localHour(date, tz);
  return hour >= 8 && hour < 21;
}

function ymdToUtcMs(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function utcMsToYmd(ms: number): string {
  const d = new Date(ms);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

export function addDaysToYmd(ymd: string, days: number): string {
  return utcMsToYmd(ymdToUtcMs(ymd) + days * 86_400_000);
}

/** Whole calendar days from `fromYmd` to `toYmd` (to − from). */
export function diffLocalDays(fromYmd: string, toYmd: string): number {
  return Math.round((ymdToUtcMs(toYmd) - ymdToUtcMs(fromYmd)) / 86_400_000);
}

function isBusinessDay(ymd: string): boolean {
  const dow = new Date(ymdToUtcMs(ymd)).getUTCDay();
  return dow >= 1 && dow <= 5;
}

/** Business days in (fromYmd, toYmd] — Mon–Fri, no holiday calendar. */
export function businessDaysBetween(fromYmd: string, toYmd: string): number {
  let count = 0;
  let cursor = fromYmd;
  while (diffLocalDays(cursor, toYmd) > 0) {
    cursor = addDaysToYmd(cursor, 1);
    if (isBusinessDay(cursor)) count += 1;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------

export type EngineDecision =
  | { kind: "send_text"; step: StepId; stepIndex: number; scriptId: ScriptId; body: string }
  | { kind: "place_call"; step: StepId; stepIndex: number; attempt: number; voicemailAllowed: boolean }
  | { kind: "hold"; step: StepId; stepIndex: number; reason: "missing_token"; missingTokens: string[]; detail: string }
  | {
      kind: "wait";
      step: StepId | null;
      reason: "not_due" | "outside_window" | "same_hour_guard" | "call_day_cap";
      detail: string;
    }
  | {
      kind: "skip";
      reason:
        | "medicare_excluded"
        | "no_consent"
        | "opted_out"
        | "stopped"
        | "complete"
        | "tier_ineligible"
        | "caps_reached";
      detail: string;
    }
  | { kind: "complete" };

function countKind(lead: SequenceLead, steps: CadenceStep[], kind: "text" | "call"): number {
  return steps.filter((s) => s.kind === kind && lead.stepSentAt[s.id]).length;
}

export function textCount(lead: SequenceLead): number {
  return countKind(lead, cadenceFor(lead).steps, "text");
}

export function callCount(lead: SequenceLead): number {
  return countKind(lead, cadenceFor(lead).steps, "call");
}

function lastTouchMs(lead: SequenceLead): number | null {
  let max: number | null = null;
  for (const iso of Object.values(lead.stepSentAt)) {
    if (!iso) continue;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms) && (max === null || ms > max)) max = ms;
  }
  return max;
}

function lastCallLocalDate(lead: SequenceLead, tz: string): string | null {
  const { steps } = cadenceFor(lead);
  let latest: string | null = null;
  for (const step of steps) {
    if (step.kind !== "call") continue;
    const iso = lead.stepSentAt[step.id];
    if (!iso) continue;
    const ymd = localDateString(new Date(iso), tz);
    if (latest === null || ymd > latest) latest = ymd;
  }
  return latest;
}

function stepIsDue(lead: SequenceLead, step: CadenceStep, now: Date, tz: string): boolean {
  const submitted = new Date(lead.submittedAt);
  switch (step.due.type) {
    case "at_submit":
      return now.getTime() >= submitted.getTime();
    case "after_step": {
      const base = lead.stepSentAt[step.due.step];
      if (!base) return false;
      return now.getTime() >= Date.parse(base) + step.due.minutes * 60_000;
    }
    case "day_offset":
      return diffLocalDays(localDateString(submitted, tz), localDateString(now, tz)) >= step.due.days;
    case "business_day_offset":
      return businessDaysBetween(localDateString(submitted, tz), localDateString(now, tz)) >= step.due.days;
  }
}

export function planNextAction(lead: SequenceLead, now: Date): EngineDecision {
  // Gate 1 — Medicare hard exclusion (§6.5). The engine never sees the
  // record; it is routed to the Oct 22 human text path elsewhere.
  if (lead.line === "Medicare") {
    return { kind: "skip", reason: "medicare_excluded", detail: "Medicare line — text + human path only, no automated sequence (§6.5)" };
  }
  // Gate 2 — opt-out is forever (§1.3.3).
  if (lead.optoutFlag === "Yes") {
    return { kind: "skip", reason: "opted_out", detail: "Opt-out Flag = Yes — never touched again" };
  }
  // Gate 3 — terminal/stopped states.
  const status = lead.status ?? "";
  if (status.startsWith("Stopped")) {
    return { kind: "skip", reason: "stopped", detail: `Sequence Status = ${status}` };
  }
  if (status === "Complete") {
    return { kind: "skip", reason: "complete", detail: "Sequence Status = Complete" };
  }
  // Gate 4 — consent (§1.1): no checkbox + timestamp, no automation.
  if (lead.consentStatus !== "Granted" || !lead.consentTimestamp) {
    return {
      kind: "skip",
      reason: "no_consent",
      detail: "No granted consent with timestamp on the record — routes to Bethany for manual handling only",
    };
  }

  const cadence = cadenceFor(lead);
  // Gate 5 — Annuity Checkup runs Tier A/B only (Oct 22 §3).
  if (cadence.id === "annuity" && lead.tier !== "A" && lead.tier !== "B") {
    return {
      kind: "skip",
      reason: "tier_ineligible",
      detail: `Annuity Checkup tier ${lead.tier ?? "unknown"} — only Tier A/B enter the sequence`,
    };
  }

  const tz = resolveLeadTimezone(lead);
  let idx = lead.currentStep;
  // A call step whose cap is already reached is stepped over (the
  // cadence's own construction makes this unreachable in normal runs —
  // it exists so corrupt state degrades to texts-only, never to a
  // fourth call).
  while (idx < cadence.steps.length) {
    const candidate = cadence.steps[idx];
    if (candidate && candidate.kind === "call" && callCount(lead) >= MAX_CALLS) idx += 1;
    else break;
  }
  if (idx >= cadence.steps.length) return { kind: "complete" };
  const step = cadence.steps[idx];
  if (!step) return { kind: "complete" };

  // Gate 6a — text cap.
  if (step.kind === "text" && textCount(lead) >= MAX_TEXTS[cadence.id]) {
    return { kind: "skip", reason: "caps_reached", detail: `Text cap reached (${MAX_TEXTS[cadence.id]})` };
  }

  // Due?
  if (!stepIsDue(lead, step, now, tz)) {
    return { kind: "wait", step: step.id, reason: "not_due", detail: `Step ${step.id} is not due yet` };
  }

  // Gate 6b — the 8 AM–9 PM called-party window. A step that falls due
  // overnight simply fires at the next 8 AM tick (Oct 22 rule, kept).
  if (!withinSendWindow(now, tz)) {
    return { kind: "wait", step: step.id, reason: "outside_window", detail: `Outside the 8 AM–9 PM window in ${tz}` };
  }

  // Gate 6c — one call per day (§1.3).
  if (step.kind === "call" && lastCallLocalDate(lead, tz) === localDateString(now, tz)) {
    return { kind: "wait", step: step.id, reason: "call_day_cap", detail: "A call was already placed today (called-party local)" };
  }

  // Gate 6d — never two touches inside the same hour after minute 5
  // (§1.3). The minute-5 call steps are the designed exception.
  const isMinuteFiveCall = step.due.type === "after_step";
  if (!isMinuteFiveCall) {
    const last = lastTouchMs(lead);
    if (last !== null && now.getTime() - last < 3_600_000) {
      return { kind: "wait", step: step.id, reason: "same_hour_guard", detail: "Last touch was under an hour ago" };
    }
  }

  if (step.kind === "text") {
    // Gate 7 — token rule (§2.1): an unresolved token holds the lead
    // for Bethany; the text never fires half-personalized.
    const rendered = renderScript(step.scriptId ?? "text1", {
      firstName: lead.firstName,
      line: lead.line,
      concern: lead.concern,
      bestTime: lead.bestTime,
      tier: lead.tier,
    });
    if (rendered.missingTokens.length > 0) {
      return {
        kind: "hold",
        step: step.id,
        stepIndex: idx,
        reason: "missing_token",
        missingTokens: rendered.missingTokens,
        detail: `Step ${step.id} held for Bethany — unresolved token(s): ${rendered.missingTokens.join(", ")}`,
      };
    }
    return { kind: "send_text", step: step.id, stepIndex: idx, scriptId: step.scriptId ?? "text1", body: rendered.body };
  }

  const attempt = callCount(lead) + 1;
  return {
    kind: "place_call",
    step: step.id,
    stepIndex: idx,
    attempt,
    // Voicemail variant only on attempts 2 and 3, never attempt 1 (§2.3).
    voicemailAllowed: attempt >= 2,
  };
}
