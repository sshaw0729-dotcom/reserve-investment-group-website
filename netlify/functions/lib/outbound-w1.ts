// W1 LOOP CLOSER — merged staging steps (feature branch, NOT live).
//
// Charter (Claude Tech & AI Council memo, stamped by Ron 2026-12-11):
// on a Retell `call_analyzed` for an opted-in outbound call, stage one
// Folk note (summary + next steps), one Folk task for Ron with a due
// date, and one Gmail draft of the follow-up. Never send anything.
//
// THE MERGE (why this file exists): the deployed webhook already writes
// ONE Folk note per call (the §6.6 outcome note in
// outbound-retell-webhook.ts). W1 must extend that note, never stack a
// second one. So the note step stays in the webhook — it now also
// carries the call summary (parser: outbound-retell.ts) — and this
// module runs the remaining two steps (task + draft) plus the register
// line, called from handleRetellCallEvent after the note is written.
//
// This is a TypeScript mirror of the HQ Python consumer
// (~/workspace/worker-pilots/w1/w1_loop_closer.py); the guard rules and
// draft text are kept identical so whichever host HQ switches on, the
// behavior is the same.
//
// Known seams (see ~/workspace/worker-pilots/W1-SWITCH-PREP.md):
//   - No Gmail path exists in the Netlify functions tree today, so the
//     only draft stager wired here is the shadow stager: it records
//     the full draft in the staging record and creates nothing. A live
//     Gmail stager is an on-switch provisioning step, not code that
//     exists yet.
//   - The register line is emitted as a structured function-log entry
//     (emitShadowLog, source "w1-register"). Persisting it to the
//     pilot register the watcher reads is an on-switch step.
//   - The pilot cap (10 connected calls) and duplicate-delivery
//     detection are enforced by the HQ consumer/watcher reading the
//     register, not by this stateless function.

import { emitShadowLog } from "./outbound-mode";
import type { FolkSequenceWriter } from "./outbound-folk-writer";
import type { RetellCallEvent } from "./outbound-retell";
import type { SequenceLead } from "./outbound-engine";

export type W1DraftInput = {
  personId: string;
  to: string;
  subject: string;
  body: string;
  callId?: string;
};

/** Creates the follow-up draft and returns its ID. Returning null
 * means "recorded, not created" (shadow posture). */
export type W1DraftStager = (input: W1DraftInput) => Promise<string | null>;

export type W1StagingDeps = {
  writer: FolkSequenceWriter;
  stageDraft: W1DraftStager;
  /** RETELL_AGENT_ID. When set, staging skips payloads from any other
   * agent (the sequence engine's own outcome write is NOT skipped —
   * that write is the engine's charter, not W1's to veto). */
  expectedAgentId?: string;
  /** Folk user the task assigns to. Omit to let Folk default to the
   * API key owner (the workspace's only user today). */
  assigneeUserId?: string;
};

export type W1StagingRecord = {
  pilot: "W1";
  ts: string;
  retell_call_id?: string;
  retell_agent_id?: string;
  status: "AGENT-STAGED" | "STAGED_PARTIAL" | "SKIPPED";
  reason?: string;
  disposition?: string;
  folk_person_id?: string;
  folk_note_id: string | null;
  folk_task_id?: string | null;
  task_due_at?: string;
  draft_status?: string;
  gmail_draft_id?: string | null;
  errors?: string[];
};

const ET_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function etDateISO(now: Date): string {
  // en-CA yields YYYY-MM-DD.
  return ET_FORMAT.format(now);
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function nextBusinessDayISO(iso: string): string {
  let cur = addDays(iso, 1);
  for (;;) {
    const dow = new Date(`${cur}T12:00:00Z`).getUTCDay();
    if (dow !== 0 && dow !== 6) return cur;
    cur = addDays(cur, 1);
  }
}

/** Due date rule, identical to the Python consumer: an ISO date named
 * in the callback preference wins; otherwise the next business day. */
export function w1TaskDueDate(evt: RetellCallEvent, now: Date): string {
  const m = evt.callbackPreference?.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (m?.[1]) return m[1];
  return nextBusinessDayISO(etDateISO(now));
}

/** True only on an explicit opt-out/revocation value. Mirrors
 * consent_blocks_draft in the Python consumer. */
export function consentBlocksDraft(consentStatus: string | undefined): boolean {
  if (!consentStatus) return false;
  const s = consentStatus.toLowerCase();
  return (s.includes("opt") && s.includes("out")) || s.includes("revok") || s.includes("do not contact");
}

/** Draft text, identical to the Python consumer's build_draft. Built
 * only from payload/record facts; no product claims. */
export function buildW1Draft(
  lead: Pick<SequenceLead, "firstName">,
  evt: RetellCallEvent,
  disposition: string
): { subject: string; body: string } {
  const name = lead.firstName?.trim() || "there";
  const lines = [`Hi ${name},`, "", "Thanks for speaking with us today."];
  if (evt.booked) {
    lines.push(
      "Your appointment is on the books — we look forward to it. If anything changes, just reply to this email."
    );
  } else if (evt.callbackPreference) {
    lines.push(
      `You mentioned ${evt.callbackPreference} works for a callback — we'll be in touch then. If another time suits you better, just reply and let us know.`
    );
  } else {
    lines.push(
      "I wanted to follow up on our conversation. If you'd like to take the next step, just reply to this email and we'll set it up."
    );
  }
  lines.push("", "Best regards,", "Ron Shaw", "Reserve Investment Group", "(216) 284-3615");
  void disposition;
  return { subject: "Following up on our call today", body: lines.join("\n") };
}

/** The only draft stager that exists for this host today: it records
 * the complete draft in the staging trail and creates nothing. A live
 * Gmail stager is an on-switch provisioning step (no Gmail API path
 * exists in the functions tree). */
export function createShadowDraftStager(): W1DraftStager {
  return async (input) => {
    emitShadowLog({
      source: "w1",
      personId: input.personId,
      action: "w1_draft_would_stage",
      detail: { to: input.to, subject: input.subject, body: input.body, callId: input.callId ?? null },
    });
    return null;
  };
}

/** Run W1's task + draft steps for one analyzed call whose §6.6 note
 * has already been written by the webhook. Emits exactly one register
 * record per call and returns it. */
export async function stageW1FollowUp(
  evt: RetellCallEvent,
  lead: SequenceLead,
  disposition: string,
  noteId: string | null,
  deps: W1StagingDeps,
  now: Date = new Date()
): Promise<W1StagingRecord> {
  const base: W1StagingRecord = {
    pilot: "W1",
    ts: now.toISOString(),
    retell_call_id: evt.callId,
    retell_agent_id: evt.agentId,
    status: "AGENT-STAGED",
    disposition,
    folk_person_id: lead.personId,
    folk_note_id: noteId,
    gmail_draft_id: null,
  };

  const finish = (record: W1StagingRecord): W1StagingRecord => {
    emitShadowLog({
      source: "w1-register",
      personId: lead.personId,
      action: "w1_staging_record",
      detail: { ...record },
    });
    return record;
  };

  if (evt.agentId && deps.expectedAgentId && evt.agentId !== deps.expectedAgentId) {
    return finish({ ...base, status: "SKIPPED", reason: "agent_mismatch" });
  }

  const errors: string[] = [];

  // Step 2 — Folk task for Ron with a due date.
  const due = w1TaskDueDate(evt, now);
  let taskId: string | null = null;
  try {
    taskId = await deps.writer.createTask(lead.personId, {
      title: `Follow up: ${lead.firstName?.trim() || "lead"} (${disposition})`,
      dueAt: due,
      description:
        `Staged by W1 Loop Closer from Retell call ${evt.callId ?? "unknown"}.\n` +
        `Disposition: ${disposition}. Folk note: ${noteId ?? "see function log (shadow) or FAILED — see run log"}.\n` +
        "A Gmail draft of the follow-up is staged for Ron's review; nothing has been sent.",
      assignedUserIds: deps.assigneeUserId ? [deps.assigneeUserId] : undefined,
    });
  } catch (err) {
    errors.push(`task: ${err instanceof Error ? err.message : String(err)}`);
  }

  // Step 3 — Gmail draft, behind the consent/opt-out guards.
  let draftStatus: string;
  let draftId: string | null = null;
  if (disposition === "optout" || evt.optoutDetected) {
    draftStatus = "SKIPPED_OPTOUT";
  } else if (consentBlocksDraft(lead.consentStatus)) {
    draftStatus = "SKIPPED_CONSENT";
  } else if (!lead.email) {
    draftStatus = "SKIPPED_NO_EMAIL";
  } else {
    try {
      const draft = buildW1Draft(lead, evt, disposition);
      draftId = await deps.stageDraft({
        personId: lead.personId,
        to: lead.email,
        subject: draft.subject,
        body: draft.body,
        callId: evt.callId,
      });
      draftStatus = draftId ? "STAGED" : "WOULD_STAGE";
    } catch (err) {
      errors.push(`draft: ${err instanceof Error ? err.message : String(err)}`);
      draftStatus = "FAILED";
    }
  }

  return finish({
    ...base,
    status: errors.length ? "STAGED_PARTIAL" : "AGENT-STAGED",
    folk_task_id: taskId,
    task_due_at: due,
    draft_status: draftStatus,
    gmail_draft_id: draftId,
    ...(errors.length ? { errors } : {}),
  });
}
