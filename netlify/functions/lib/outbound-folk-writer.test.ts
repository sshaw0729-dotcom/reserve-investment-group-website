import { afterEach, describe, expect, it, vi } from "vitest";
import { createFolkSequenceWriter } from "./outbound-folk-writer";
import { FOLK_WEBSITE_LEADS_GROUP_ID } from "./folk";

// The real adapter is phase-3b's write path. Its one dangerous failure
// mode would be clobbering Folk group memberships on PATCH — this test
// pins the merge behavior with a stubbed Folk API: fetch the person,
// then PATCH with the person's existing groups preserved plus the
// workflow fields scoped to the Website Leads group.

const ORIGINAL_KEY = process.env.FOLK_API_KEY;

function jsonResponse(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as unknown as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  if (ORIGINAL_KEY === undefined) delete process.env.FOLK_API_KEY;
  else process.env.FOLK_API_KEY = ORIGINAL_KEY;
});

describe("createFolkSequenceWriter (real adapter, stubbed API)", () => {
  it("PATCHes workflow fields without dropping group membership", async () => {
    process.env.FOLK_API_KEY = "folk-test-key";
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url: String(url), init });
        if (init?.method === "PATCH") return jsonResponse({ data: {} });
        return jsonResponse({
          data: {
            id: "per_1",
            emails: ["alex@example.com"],
            phones: ["+12165550101"],
            groups: [{ id: FOLK_WEBSITE_LEADS_GROUP_ID }, { id: "grp_other" }],
          },
        });
      })
    );

    const writer = createFolkSequenceWriter();
    const ok = await writer.updateWorkflowFields("per_1", {
      "Sequence Step": 3,
      "Sequence Status": "Active",
    });
    expect(ok).toBe(true);

    const patch = calls.find((c) => c.init?.method === "PATCH");
    expect(patch).toBeDefined();
    expect(patch?.url).toBe("https://api.folk.app/v1/people/per_1");
    const sent = JSON.parse(String(patch?.init?.body)) as {
      groups: Array<{ id: string }>;
      customFieldValues: Record<string, Record<string, unknown>>;
    };
    expect(sent.groups.map((g) => g.id)).toEqual(
      expect.arrayContaining([FOLK_WEBSITE_LEADS_GROUP_ID, "grp_other"])
    );
    expect(sent.customFieldValues[FOLK_WEBSITE_LEADS_GROUP_ID]).toEqual({
      "Sequence Step": 3,
      "Sequence Status": "Active",
    });
  });

  it("createTask posts the verified Folk task shape and returns the ID (W1)", async () => {
    process.env.FOLK_API_KEY = "folk-test-key";
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url: String(url), init });
        return jsonResponse({ data: { id: "tsk_123" } });
      })
    );
    const writer = createFolkSequenceWriter();
    const id = await writer.createTask("per_1", {
      title: "Follow up: Alex (engaged)",
      dueAt: "2026-12-15",
      description: "Staged by W1 Loop Closer.",
    });
    expect(id).toBe("tsk_123");
    expect(calls[0]?.url).toBe("https://api.folk.app/v1/tasks");
    const sent = JSON.parse(String(calls[0]?.init?.body)) as Record<string, unknown>;
    expect(sent).toMatchObject({
      entity: { id: "per_1" },
      title: "Follow up: Alex (engaged)",
      dueAt: "2026-12-15",
    });
  });

  it("returns false (no PATCH) when the person cannot be fetched", async () => {
    process.env.FOLK_API_KEY = "folk-test-key";
    const fetchMock = vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) }) as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);
    const writer = createFolkSequenceWriter();
    await expect(writer.updateWorkflowFields("per_missing", { "Sequence Step": 1 })).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1); // the GET only
  });
});
