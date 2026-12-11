// Outbound follow-up workflow — the Folk write path, behind an
// interface so the engine/runner never touch the real API in tests or
// in shadow mode.
//
//   - MockFolkWriter: in-memory capture for tests. Every would-be
//     field write and note is recorded for exact assertion.
//   - createShadowFolkWriter: emits structured shadow-log entries
//     instead of writing. This is what every phase-3a entry point uses.
//   - createFolkSequenceWriter: the real adapter (fetch the person by
//     id first, then PATCH through folkUpdatePerson so group
//     memberships are merged, never clobbered). It is only selected
//     when OUTBOUND_LIVE === "true" — phase 3b territory — and nothing
//     in phase 3a calls it.
//
// Field writes target the Website Leads group with the display names
// phases 1–2 created (Consent Status, Sequence Step, …).

import {
  folkCreateNote,
  folkCreateNoteWithId,
  folkCreateTask,
  folkGetPersonById,
  folkUpdatePerson,
  FOLK_WEBSITE_LEADS_GROUP_ID,
} from "./folk";
import { emitShadowLog, outboundLiveEnabled, type ShadowLogEntry } from "./outbound-mode";

export type FolkTaskInput = {
  title: string;
  dueAt: string;
  description?: string;
  assignedUserIds?: string[];
};

export interface FolkSequenceWriter {
  updateWorkflowFields(personId: string, fields: Record<string, unknown>): Promise<boolean>;
  createNote(personId: string, content: string): Promise<boolean>;
  /** ID-returning note write (W1 register chain). Null when the write
   * did not happen (shadow posture or API failure). */
  createNoteWithId(personId: string, content: string): Promise<string | null>;
  /** Folk task creation (W1 Loop Closer). Null in shadow posture or on
   * API failure; the task itself is recorded either way. */
  createTask(personId: string, input: FolkTaskInput): Promise<string | null>;
}

export class MockFolkWriter implements FolkSequenceWriter {
  updates: Array<{ personId: string; fields: Record<string, unknown> }> = [];
  notes: Array<{ personId: string; content: string }> = [];
  tasks: Array<{ personId: string; input: FolkTaskInput }> = [];
  private noteSeq = 0;
  private taskSeq = 0;

  async updateWorkflowFields(personId: string, fields: Record<string, unknown>): Promise<boolean> {
    this.updates.push({ personId, fields });
    return true;
  }

  async createNote(personId: string, content: string): Promise<boolean> {
    return (await this.createNoteWithId(personId, content)) !== null;
  }

  async createNoteWithId(personId: string, content: string): Promise<string | null> {
    this.notes.push({ personId, content });
    this.noteSeq += 1;
    return `nte_mock_${String(this.noteSeq).padStart(3, "0")}`;
  }

  async createTask(personId: string, input: FolkTaskInput): Promise<string | null> {
    this.tasks.push({ personId, input });
    this.taskSeq += 1;
    return `tsk_mock_${String(this.taskSeq).padStart(3, "0")}`;
  }
}

export function createShadowFolkWriter(sink?: ShadowLogEntry[]): FolkSequenceWriter {
  return {
    async updateWorkflowFields(personId, fields) {
      const entry = emitShadowLog({
        source: "folk-writer",
        personId,
        action: "folk_fields_would_update",
        detail: { groupId: FOLK_WEBSITE_LEADS_GROUP_ID, fields },
      });
      sink?.push(entry);
      return true;
    },
    async createNote(personId, content) {
      const entry = emitShadowLog({
        source: "folk-writer",
        personId,
        action: "folk_note_would_create",
        detail: { content },
      });
      sink?.push(entry);
      return true;
    },
    async createNoteWithId(personId, content) {
      const entry = emitShadowLog({
        source: "folk-writer",
        personId,
        action: "folk_note_would_create",
        detail: { content },
      });
      sink?.push(entry);
      return null; // shadow posture: no note exists, so no ID exists
    },
    async createTask(personId, input) {
      const entry = emitShadowLog({
        source: "folk-writer",
        personId,
        action: "folk_task_would_create",
        detail: { ...input },
      });
      sink?.push(entry);
      return null; // shadow posture: no task exists, so no ID exists
    },
  };
}

export function createFolkSequenceWriter(): FolkSequenceWriter {
  return {
    async updateWorkflowFields(personId, fields) {
      const person = await folkGetPersonById(personId);
      if (!person) return false;
      return folkUpdatePerson(person, {
        customFieldValues: { [FOLK_WEBSITE_LEADS_GROUP_ID]: fields },
      });
    },
    async createNote(personId, content) {
      return folkCreateNote(personId, content);
    },
    async createNoteWithId(personId, content) {
      return folkCreateNoteWithId(personId, content);
    },
    async createTask(personId, input) {
      return folkCreateTask(personId, input);
    },
  };
}

/** The writer every entry point should use: real only in live mode,
 * shadow-logging otherwise. In phase 3a live mode is never enabled. */
export function createOutboundWriter(sink?: ShadowLogEntry[]): FolkSequenceWriter {
  return outboundLiveEnabled() ? createFolkSequenceWriter() : createShadowFolkWriter(sink);
}
