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
  folkGetPersonById,
  folkUpdatePerson,
  FOLK_WEBSITE_LEADS_GROUP_ID,
} from "./folk";
import { emitShadowLog, outboundLiveEnabled, type ShadowLogEntry } from "./outbound-mode";

export interface FolkSequenceWriter {
  updateWorkflowFields(personId: string, fields: Record<string, unknown>): Promise<boolean>;
  createNote(personId: string, content: string): Promise<boolean>;
}

export class MockFolkWriter implements FolkSequenceWriter {
  updates: Array<{ personId: string; fields: Record<string, unknown> }> = [];
  notes: Array<{ personId: string; content: string }> = [];

  async updateWorkflowFields(personId: string, fields: Record<string, unknown>): Promise<boolean> {
    this.updates.push({ personId, fields });
    return true;
  }

  async createNote(personId: string, content: string): Promise<boolean> {
    this.notes.push({ personId, content });
    return true;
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
  };
}

/** The writer every entry point should use: real only in live mode,
 * shadow-logging otherwise. In phase 3a live mode is never enabled. */
export function createOutboundWriter(sink?: ShadowLogEntry[]): FolkSequenceWriter {
  return outboundLiveEnabled() ? createFolkSequenceWriter() : createShadowFolkWriter(sink);
}
