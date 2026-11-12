// Outbound follow-up workflow — the tick runner.
//
// Executes the engine's decisions: sends via the (shadow-gated)
// clients, persists state via the Folk writer, and logs every touch
// the §6.6 way (step + timestamp note per touch, same day). One pass
// advances a lead by at most one touch — the cadence's spacing lives
// in the engine's due rules, and the scheduler ticks every few
// minutes, so minute-0/minute-5 latency comes from the Folk webhook
// kick (outbound-folk-webhook.ts) while the tick is the sweeper and
// the safety net for everything else.
//
// In shadow mode the runner is the harness: feed it fixture leads and
// a MockFolkWriter and the whole machine runs end-to-end with zero
// production writes and zero real sends.

import {
  cadenceFor,
  planNextAction,
  type EngineDecision,
  type SequenceLead,
} from "./outbound-engine";
import { emitShadowLog, type ShadowLogEntry } from "./outbound-mode";
import type { FolkSequenceWriter } from "./outbound-folk-writer";
import { quoSendSms, type QuoSendResult } from "./outbound-quo";
import { retellCreateCall, type RetellCallResult } from "./outbound-retell";

export type SendSmsFn = (input: {
  to: string;
  body: string;
  personId?: string;
  step?: string;
}) => Promise<QuoSendResult>;

export type PlaceCallFn = (input: {
  toNumber: string;
  personId: string;
  step: string;
  attempt: number;
  voicemailAllowed: boolean;
  firstName?: string;
  line?: string;
}) => Promise<RetellCallResult>;

export type RunnerDeps = {
  sendSms: SendSmsFn;
  placeCall: PlaceCallFn;
  writer: FolkSequenceWriter;
};

export function liveDeps(writer: FolkSequenceWriter): RunnerDeps {
  // "Live" deps still pass through the shadow gate inside each client —
  // with OUTBOUND_LIVE unset they log instead of sending.
  return { sendSms: quoSendSms, placeCall: retellCreateCall, writer };
}

export type RunLeadResult = {
  lead: SequenceLead;
  decision: EngineDecision;
  entries: ShadowLogEntry[];
};

function logDecision(
  entries: ShadowLogEntry[],
  lead: SequenceLead,
  action: string,
  detail: Record<string, unknown>
): void {
  entries.push(
    emitShadowLog({ source: "runner", personId: lead.personId, action, detail })
  );
}

export async function runLeadOnce(
  input: SequenceLead,
  now: Date,
  deps: RunnerDeps
): Promise<RunLeadResult> {
  const lead: SequenceLead = { ...input, stepSentAt: { ...input.stepSentAt } };
  const entries: ShadowLogEntry[] = [];
  const decision = planNextAction(lead, now);
  const nowIso = now.toISOString();

  switch (decision.kind) {
    case "send_text": {
      if (!lead.phone) {
        logDecision(entries, lead, "hold_no_phone", { step: decision.step });
        await deps.writer.createNote(
          lead.personId,
          `[outbound] ${nowIso} — step ${decision.step} held for Bethany: no phone number on the record.`
        );
        return { lead, decision, entries };
      }
      const res = await deps.sendSms({
        to: lead.phone,
        body: decision.body,
        personId: lead.personId,
        step: decision.step,
      });
      if (!res.ok) {
        logDecision(entries, lead, "sms_failed", { step: decision.step, error: res.error ?? "unknown" });
        return { lead, decision, entries };
      }
      lead.stepSentAt[decision.step] = nowIso;
      lead.currentStep = decision.stepIndex + 1;
      const isLast = lead.currentStep >= cadenceFor(lead).steps.length;
      const newStatus = isLast ? "Complete" : "Active";
      lead.status = newStatus;
      await deps.writer.updateWorkflowFields(lead.personId, {
        "Sequence Step": lead.currentStep,
        "Sequence Status": newStatus,
      });
      await deps.writer.createNote(
        lead.personId,
        `[outbound] ${nowIso} — text sent (step ${decision.step}${res.shadow ? ", shadow mode" : ""}): "${decision.body.slice(0, 120)}${decision.body.length > 120 ? "…" : ""}"`
      );
      logDecision(entries, lead, "sms_sent", {
        step: decision.step,
        shadow: res.shadow,
        newStatus,
      });
      return { lead, decision, entries };
    }

    case "place_call": {
      if (!lead.phone) {
        logDecision(entries, lead, "hold_no_phone", { step: decision.step });
        await deps.writer.createNote(
          lead.personId,
          `[outbound] ${nowIso} — step ${decision.step} held for Bethany: no phone number on the record.`
        );
        return { lead, decision, entries };
      }
      const res = await deps.placeCall({
        toNumber: lead.phone,
        personId: lead.personId,
        step: decision.step,
        attempt: decision.attempt,
        voicemailAllowed: decision.voicemailAllowed,
        firstName: lead.firstName,
        line: lead.line,
      });
      if (!res.ok) {
        logDecision(entries, lead, "call_failed", { step: decision.step, error: res.error ?? "unknown" });
        return { lead, decision, entries };
      }
      // The attempt counts when placed; the outcome (booked / engaged /
      // opt-out / no-answer) arrives asynchronously via the Retell
      // webhook and is applied by outbound-stops.ts.
      lead.stepSentAt[decision.step] = nowIso;
      lead.currentStep = decision.stepIndex + 1;
      lead.status = "Active";
      await deps.writer.updateWorkflowFields(lead.personId, {
        "Sequence Step": lead.currentStep,
        "Sequence Status": "Active",
      });
      await deps.writer.createNote(
        lead.personId,
        `[outbound] ${nowIso} — AI call placed (step ${decision.step}, attempt ${decision.attempt}${decision.voicemailAllowed ? ", voicemail variant armed" : ""}${res.shadow ? ", shadow mode" : ""}). Outcome pending via webhook.`
      );
      logDecision(entries, lead, "call_placed", {
        step: decision.step,
        attempt: decision.attempt,
        shadow: res.shadow,
      });
      return { lead, decision, entries };
    }

    case "hold": {
      // §2.1 token rule: held for Bethany — a note on the record, no
      // send, and the step does NOT advance.
      await deps.writer.createNote(
        lead.personId,
        `[outbound] ${nowIso} — step ${decision.step} HELD for Bethany: unresolved token(s) ${decision.missingTokens.join(", ")}. The text never fires with an empty token (§2.1).`
      );
      logDecision(entries, lead, "held_for_bethany", {
        step: decision.step,
        missingTokens: decision.missingTokens,
      });
      return { lead, decision, entries };
    }

    case "complete": {
      lead.status = "Complete";
      await deps.writer.updateWorkflowFields(lead.personId, {
        "Sequence Status": "Complete",
      });
      await deps.writer.createNote(
        lead.personId,
        `[outbound] ${nowIso} — sequence complete. No further automated touches from this workflow.`
      );
      logDecision(entries, lead, "sequence_complete", {});
      return { lead, decision, entries };
    }

    case "wait":
    case "skip": {
      logDecision(entries, lead, decision.kind, {
        step: "step" in decision ? decision.step : null,
        reason: decision.reason,
        detail: decision.detail,
      });
      return { lead, decision, entries };
    }
  }
}

export async function runOutboundTick(
  leads: SequenceLead[],
  now: Date,
  deps: RunnerDeps
): Promise<{ leads: SequenceLead[]; entries: ShadowLogEntry[] }> {
  const entries: ShadowLogEntry[] = [];
  const updated: SequenceLead[] = [];
  for (const lead of leads) {
    const result = await runLeadOnce(lead, now, deps);
    updated.push(result.lead);
    entries.push(...result.entries);
  }
  return { leads: updated, entries };
}
