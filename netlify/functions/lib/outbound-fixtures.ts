// Outbound follow-up workflow — TEST FIXTURES for shadow mode.
//
// These are the records the shadow scheduler sweeps and the harness
// tests drive. All phone numbers are 555-01XX (reserved fictional
// range); all people are invented. Nothing here is a real lead, and in
// shadow mode nothing here can be contacted anyway — the clients and
// the Folk writer are log-only while OUTBOUND_LIVE is unset.

import type { SequenceLead } from "./outbound-engine";

export function buildShadowFixtures(now: Date = new Date()): SequenceLead[] {
  const submitted = new Date(now.getTime() - 2 * 60_000); // 2 minutes ago
  const base = {
    status: "Active",
    currentStep: 0,
    stepSentAt: {},
    submittedAt: submitted.toISOString(),
    consentStatus: "Granted",
    consentTimestamp: submitted.toISOString().slice(0, 10),
  };
  return [
    {
      ...base,
      personId: "fixture-happy-path",
      firstName: "Alex",
      phone: "+12165550101",
      email: "alex@example.com",
      line: "auto & home",
      timezone: "America/New_York",
    },
    {
      ...base,
      personId: "fixture-medicare",
      firstName: "Mary",
      phone: "+12165550102",
      email: "mary@example.com",
      line: "Medicare",
      timezone: "America/New_York",
    },
    {
      ...base,
      personId: "fixture-no-consent",
      firstName: "Noah",
      phone: "+12165550103",
      email: "noah@example.com",
      line: "life",
      timezone: "America/New_York",
      consentStatus: "Not given",
      consentTimestamp: undefined,
    },
    {
      ...base,
      personId: "fixture-annuity-tier-a",
      firstName: "Grace",
      phone: "+12165550104",
      email: "grace@example.com",
      line: "annuity checkup",
      timezone: "America/New_York",
      tier: "A" as const,
      concern: "the fees on my current contract",
      bestTime: "weekday mornings",
    },
  ];
}
