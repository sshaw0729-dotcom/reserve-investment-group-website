// Outbound follow-up workflow — run-mode gate + shadow log.
//
// SHADOW MODE IS THE DEFAULT AND THE ONLY MODE PHASE 3a RUNS IN.
// The workflow is live only when OUTBOUND_LIVE is exactly "true" in the
// Netlify environment — and phase 3b (deploy + keys + webhook creation +
// Retell provisioning + Ron's drill) is what flips it, never a code
// change alone. While shadow is on:
//   - the Quo and Retell clients never call their APIs; every would-be
//     send/placement becomes a structured shadow-log entry instead;
//   - the Folk writer is the logging writer, so no production Folk
//     record is written;
//   - the scheduler sweeps fixture records only.
//
// Spec: rig-outbound-followup-workflow-spec-2026-11-07.md §7.1 step 5
// ("Orchestrator built and tested in shadow mode — sequences run against
// test records, sends suppressed, logs reviewed").

export function outboundLiveEnabled(): boolean {
  return process.env.OUTBOUND_LIVE === "true";
}

export type ShadowLogEntry = {
  ts: string;
  source: string;
  personId?: string;
  action: string;
  detail: Record<string, unknown>;
};

/** Emit one structured shadow-log entry (function log + return value so
 * callers/tests can collect the full trail of a simulated run). */
export function emitShadowLog(entry: Omit<ShadowLogEntry, "ts">): ShadowLogEntry {
  const full: ShadowLogEntry = { ts: new Date().toISOString(), ...entry };
  console.log(`[outbound-shadow] ${JSON.stringify(full)}`);
  return full;
}
