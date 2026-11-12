// Outbound follow-up workflow — build the engine's SequenceLead view
// from a Folk person (webhook payload object or API record).
//
// Folk custom-field values arrive in more than one shape depending on
// the surface (raw value, { value }, single-element arrays, date
// objects), so every read unwraps defensively. Unknown shapes degrade
// to "field absent" — which the engine treats conservatively (e.g. no
// consent on the record = no automation, spec §1.1).

import { FOLK_WEBSITE_LEADS_GROUP_ID, type FolkPerson } from "./folk";
import type { SequenceLead } from "./outbound-engine";

function unwrapFieldValue(raw: unknown): unknown {
  let value = raw;
  if (Array.isArray(value)) value = value[0];
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if ("value" in obj) return obj.value;
    if ("label" in obj) return obj.label;
    if ("name" in obj) return obj.name;
  }
  return value;
}

export function pickFolkField(
  customFieldValues: FolkPerson["customFieldValues"],
  fieldName: string
): string | undefined {
  if (!customFieldValues) return undefined;
  const scopes = [
    customFieldValues[FOLK_WEBSITE_LEADS_GROUP_ID],
    ...Object.values(customFieldValues),
  ];
  for (const scope of scopes) {
    if (!scope || typeof scope !== "object") continue;
    const raw = (scope as Record<string, unknown>)[fieldName];
    if (raw === undefined) continue;
    const value = unwrapFieldValue(raw);
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return undefined;
}

export function isWebsiteLead(person: Pick<FolkPerson, "groups">): boolean {
  if (!person.groups || person.groups.length === 0) return true; // unknown → don't drop on shape alone
  return person.groups.some((g) => g.id === FOLK_WEBSITE_LEADS_GROUP_ID);
}

export function buildLeadFromFolkPerson(
  person: FolkPerson,
  overrides?: Partial<SequenceLead>
): SequenceLead {
  const cf = person.customFieldValues;
  const stepRaw = pickFolkField(cf, "Sequence Step");
  const stepNum = stepRaw ? Number(stepRaw) : NaN;
  const lead: SequenceLead = {
    personId: person.id,
    firstName: person.firstName,
    phone: person.phones?.[0],
    email: person.emails?.[0],
    line: pickFolkField(cf, "Line") ?? "general",
    consentStatus: pickFolkField(cf, "Consent Status"),
    consentTimestamp: pickFolkField(cf, "Consent Timestamp"),
    status: pickFolkField(cf, "Sequence Status"),
    currentStep: Number.isFinite(stepNum) && stepNum >= 0 ? Math.floor(stepNum) : 0,
    optoutFlag: pickFolkField(cf, "Opt-out Flag"),
    optoutDate: pickFolkField(cf, "Opt-out Date"),
    submittedAt: person.createdAt ?? new Date().toISOString(),
    stepSentAt: {},
    lastCallOutcome: pickFolkField(cf, "Last Call Outcome"),
  };
  return { ...lead, ...overrides };
}
