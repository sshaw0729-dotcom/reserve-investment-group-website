import { schedule, type Handler } from "@netlify/functions";
import { buildShadowFixtures } from "./lib/outbound-fixtures";
import { outboundLiveEnabled } from "./lib/outbound-mode";
import { createOutboundWriter } from "./lib/outbound-folk-writer";
import { liveDeps, runOutboundTick } from "./lib/outbound-runner";
import type { SequenceLead } from "./lib/outbound-engine";

// Outbound sequence sweeper — Netlify scheduled function, every 5
// minutes.
//
// Role in the architecture (see outbound-folk-webhook.ts for the full
// trigger decision): the Folk person.created webhook KICKS a new
// lead's sequence (Text 1 ≤60s, call at ~minute 5); this tick is the
// sweeper that advances every later, day-based step and the safety net
// that re-checks early steps if a webhook was missed. Both paths run
// the same engine + runner, so the two can never disagree.
//
// PHASE 3a / SHADOW: while OUTBOUND_LIVE is unset the tick sweeps the
// fixture records only — it performs NO Folk reads and NO Folk writes
// against production, and the clients log instead of sending. The
// live-mode record scan (list the Website Leads group, build leads,
// tick them) is a phase-3b wiring step and is deliberately absent
// here: the leads array is empty in live mode until that scan lands,
// so this function can never half-run against real records.

const tickHandler: Handler = async () => {
  const now = new Date();
  const live = outboundLiveEnabled();
  const leads: SequenceLead[] = live ? [] : buildShadowFixtures(now);
  const { entries } = await runOutboundTick(leads, now, liveDeps(createOutboundWriter()));
  console.log(
    `[outbound-sequence-tick] ${live ? "LIVE" : "SHADOW"} pass over ${leads.length} lead(s); ${entries.length} log entr(ies)`
  );
  return {
    statusCode: 200,
    body: JSON.stringify({ ok: true, shadow: !live, leads: leads.length, entries: entries.length }),
  };
};

export const handler = schedule("*/5 * * * *", tickHandler);
