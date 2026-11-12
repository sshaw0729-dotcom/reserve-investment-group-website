// Source-agnostic lead intake for the outbound workflow.
//
// Design law (owner, 2026-12-05): outbound calls go ONLY to people who
// submitted their own information through an inbound channel and
// consented to contact — the website form, social/ad lead forms,
// internet lead pages (e.g. the neighborhood program), mail QR codes
// that land on the site, and paid vendor leads where the vendor
// already collected the person's opt-in. Scraped, free-site and
// direct-mail list data is NEVER accepted here: those people become
// callable only by entering through one of these doors themselves.
//
// Every accepted lead is stamped with its source end-to-end:
//   intake payload → Folk "Lead Source" (human label) +
//   "Lead Source Key" (raw token) on the Website Leads record →
//   Retell call metadata (lead_source / lead_source_label) and the
//   agent's dynamic variables (source / source_label).
//
// Gates, in order, before anything is written or dialed:
//   1. consent must be boolean true (a vendor payload must ALSO carry
//      the vendor name and an opt-in attestation — the vendor's own
//      record that it collected the person's consent);
//   2. phone must normalize to a dialable US number;
//   3. the Medicare line is never AI-called (§6.5) — the lead is still
//      recorded, the call leg is skipped;
//   4. the call itself stays behind OUTBOUND_LIVE inside
//      retellCreateCall — with the flag unset the intake records the
//      lead and shadow-logs the call that would have been placed.

import {
  FOLK_WEBSITE_LEADS_GROUP_ID,
  folkCreateNote,
  folkCreatePerson,
  folkFindPersonByEmail,
  folkFindPersonByPhone,
  folkUpdatePerson,
  type FolkPerson,
} from "./folk";
import { retellCreateCall, type RetellCallResult } from "./outbound-retell";

export type IntakeLeadInput = {
  firstName?: string;
  lastName?: string;
  /** Full name, split on the first space when first/last are absent. */
  name?: string;
  email?: string;
  phone?: string;
  /** Source token: "website" | "social_ad" | "neighborhood_program" |
   * "mail_qr" | "vendor:<vendor name>". */
  source?: string;
  consent?: unknown;
  vendorName?: string;
  /** Vendor payloads only: the vendor's attestation that it collected
   * this person's contact consent/opt-in. Required for vendor leads. */
  optInAttestation?: string;
  line?: string;
  /** Free-text context passed to the team note (form/page/campaign). */
  context?: string;
};

export type NormalizedIntakeLead = {
  firstName: string;
  lastName: string;
  email?: string;
  phoneE164: string;
  source: string;
  sourceLabel: string;
  vendorName?: string;
  optInAttestation?: string;
  line: string;
  context?: string;
};

const FIXED_SOURCES: Record<string, string> = {
  website: "Website",
  social_ad: "Social Ad",
  neighborhood_program: "Neighborhood Program",
  mail_qr: "Mail QR",
};

export function sourceLabelFor(source: string, vendorName?: string): string | null {
  const fixed = FIXED_SOURCES[source];
  if (fixed) return fixed;
  if (source.startsWith("vendor:")) {
    const name = vendorName || source.slice("vendor:".length).trim();
    return name ? `Vendor: ${name}` : null;
  }
  return null;
}

/** US numbers only: 10 digits, or 11 with a leading country code 1. */
export function normalizePhone(raw: string | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

export function buildIntakeLead(
  input: IntakeLeadInput
): { ok: true; lead: NormalizedIntakeLead } | { ok: false; error: string } {
  if (input.consent !== true) return { ok: false, error: "consent_required" };

  const source = typeof input.source === "string" ? input.source.trim() : "";
  if (!source) return { ok: false, error: "source_required" };

  let vendorName: string | undefined;
  if (source.startsWith("vendor:")) {
    vendorName = (input.vendorName || source.slice("vendor:".length)).trim();
    if (!vendorName) return { ok: false, error: "vendor_name_required" };
    const attestation =
      typeof input.optInAttestation === "string" ? input.optInAttestation.trim() : "";
    if (!attestation) return { ok: false, error: "vendor_attestation_required" };
    return finish(input, source, `Vendor: ${vendorName}`, vendorName, attestation);
  }

  const label = sourceLabelFor(source);
  if (!label) return { ok: false, error: "unknown_source" };
  return finish(input, source, label);
}

function finish(
  input: IntakeLeadInput,
  source: string,
  sourceLabel: string,
  vendorName?: string,
  optInAttestation?: string
): { ok: true; lead: NormalizedIntakeLead } | { ok: false; error: string } {
  const phoneE164 = normalizePhone(input.phone);
  if (!phoneE164) return { ok: false, error: "valid_phone_required" };

  let firstName = (input.firstName ?? "").trim();
  let lastName = (input.lastName ?? "").trim();
  if (!firstName && input.name) {
    const parts = input.name.trim().split(/\s+/);
    firstName = parts[0] ?? "";
    if (!lastName) lastName = parts.slice(1).join(" ");
  }
  if (!firstName) return { ok: false, error: "name_required" };

  const email = (input.email ?? "").trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "valid_email_required" };
  }

  return {
    ok: true,
    lead: {
      firstName,
      lastName,
      email: email || undefined,
      phoneE164,
      source,
      sourceLabel,
      vendorName,
      optInAttestation,
      line: (input.line ?? "general").trim() || "general",
      context: input.context?.trim() || undefined,
    },
  };
}

/** Shape-check an untrusted JSON body, then run the same gates. */
export function parseIntakePayload(
  raw: unknown
): { ok: true; lead: NormalizedIntakeLead } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "invalid_payload" };
  const body = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  return buildIntakeLead({
    firstName: str(body.firstName) ?? str(body.first_name),
    lastName: str(body.lastName) ?? str(body.last_name),
    name: str(body.name),
    email: str(body.email),
    phone: str(body.phone),
    source: str(body.source),
    consent: body.consent,
    vendorName: str(body.vendorName) ?? str(body.vendor_name),
    optInAttestation: str(body.optInAttestation) ?? str(body.opt_in_attestation),
    line: str(body.line),
    context: str(body.context),
  });
}

export type IntakeDeps = {
  findPersonByEmail: (email: string) => Promise<FolkPerson | null>;
  findPersonByPhone: (phone: string) => Promise<FolkPerson | null>;
  createPerson: typeof folkCreatePerson;
  updatePerson: typeof folkUpdatePerson;
  createNote: (personId: string, content: string) => Promise<boolean>;
  placeCall: typeof retellCreateCall;
};

export function defaultIntakeDeps(): IntakeDeps {
  return {
    findPersonByEmail: folkFindPersonByEmail,
    findPersonByPhone: folkFindPersonByPhone,
    createPerson: folkCreatePerson,
    updatePerson: folkUpdatePerson,
    createNote: folkCreateNote,
    placeCall: retellCreateCall,
  };
}

export type IntakeResult = {
  personId: string;
  called: boolean;
  shadow: boolean;
  callId?: string;
  reason?: string;
};

/**
 * Record a consented lead in Folk (source-stamped) and fire the
 * outbound trigger. `existingPerson` is the website fast path:
 * submit-lead has already written the record (with its own §6.4
 * consent fields and granular Lead Source), so intake only adds the
 * "Lead Source Key" stamp instead of overwriting them.
 */
export async function processIntakeLead(
  lead: NormalizedIntakeLead,
  deps: IntakeDeps = defaultIntakeDeps(),
  opts: { existingPerson?: FolkPerson | null; now?: Date } = {}
): Promise<IntakeResult> {
  const now = opts.now ?? new Date();
  const today = now.toISOString().slice(0, 10);
  const groupFields: Record<string, unknown> = opts.existingPerson
    ? { "Lead Source Key": lead.source }
    : {
        "Lead Source": lead.sourceLabel,
        "Lead Source Key": lead.source,
        "Consent Status": "Granted",
        "Consent Timestamp": today,
        Line: lead.line,
      };
  const customFieldValues = { [FOLK_WEBSITE_LEADS_GROUP_ID]: groupFields };

  let person: FolkPerson | null = opts.existingPerson ?? null;
  if (!person && lead.email) person = await deps.findPersonByEmail(lead.email);
  if (!person) person = await deps.findPersonByPhone(lead.phoneE164);
  if (!person) {
    person = await deps.createPerson({
      // Folk requires an email to create a person; phone-only channel
      // leads get a clearly-marked placeholder the team replaces.
      email: lead.email ?? `intake+${lead.phoneE164.replace(/\D/g, "")}@reserveinvestmentgroup.com`,
      phone: lead.phoneE164,
      firstName: lead.firstName,
      lastName: lead.lastName || undefined,
      groupIds: [FOLK_WEBSITE_LEADS_GROUP_ID],
      customFieldValues,
    });
    if (!person) throw new Error("crm_create_failed");
  } else {
    const updated = await deps.updatePerson(person, {
      phone: lead.phoneE164,
      addGroupIds: [FOLK_WEBSITE_LEADS_GROUP_ID],
      customFieldValues,
    });
    if (!updated) throw new Error("crm_update_failed");
  }

  const noteParts = [
    `Lead received via ${lead.sourceLabel} (source key: ${lead.source}) on ${today}. Consent: granted by the lead at intake.`,
  ];
  if (lead.vendorName) {
    noteParts.push(
      `Vendor: ${lead.vendorName}. Opt-in attestation on file: "${(lead.optInAttestation ?? "").slice(0, 300)}"`
    );
  }
  if (lead.context) noteParts.push(`Context: ${lead.context}`);
  if (!lead.email) noteParts.push("No email supplied by the channel — placeholder address on this record.");
  await deps.createNote(person.id, noteParts.join("\n"));

  // §6.5: the Medicare line is human-only — recorded, never AI-called.
  if (lead.line.toLowerCase() === "medicare") {
    await deps.createNote(
      person.id,
      "Outbound intake: Medicare line — no AI call placed (§6.5). Human follow-up only."
    );
    return { personId: person.id, called: false, shadow: false, reason: "medicare_excluded" };
  }

  const call: RetellCallResult = await deps.placeCall({
    toNumber: lead.phoneE164,
    personId: person.id,
    step: "intake",
    attempt: 1,
    voicemailAllowed: false,
    firstName: lead.firstName,
    line: lead.line,
    source: lead.source,
    sourceLabel: lead.sourceLabel,
  });
  if (!call.ok) return { personId: person.id, called: false, shadow: call.shadow, reason: call.error };
  return { personId: person.id, called: true, shadow: call.shadow, callId: call.callId };
}
