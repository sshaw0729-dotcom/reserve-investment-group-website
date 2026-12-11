import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import type { HandlerContext, HandlerEvent } from "@netlify/functions";
import { handler as folkWebhookHandler, verifyFolkWebhookSignature } from "../outbound-folk-webhook";
import { handleQuoInbound } from "../outbound-quo-webhook";
import { handleRetellCallEvent } from "../outbound-retell-webhook";
import { MockFolkWriter } from "./outbound-folk-writer";
import { FOLK_WEBSITE_LEADS_GROUP_ID } from "./folk";
import type { SequenceLead } from "./outbound-engine";

// Handler-shape proof: signature verification for the Folk receiver,
// and the stop-rule wiring of the Quo / Retell handlers against a mock
// writer + stub lead resolvers. No fetch is stubbed because none of
// these paths should reach the network in shadow mode.

const ENV_KEYS = ["FOLK_WEBHOOK_SECRET", "OUTBOUND_LIVE", "RETELL_API_KEY"] as const;
const ORIGINAL_ENV = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    const original = ORIGINAL_ENV[key];
    if (original === undefined) delete process.env[key];
    else process.env[key] = original;
  }
});

const WEBHOOK_KEY = Buffer.from("phase3a-test-webhook-key-0123456789");
const WEBHOOK_SECRET = `whsec_${WEBHOOK_KEY.toString("base64")}`;

function signFolk(body: string, id: string, timestamp: string): string {
  const sig = createHmac("sha256", WEBHOOK_KEY).update(`${id}.${timestamp}.${body}`).digest("base64");
  return `v1,${sig}`;
}

function makeEvent(partial: Partial<HandlerEvent>): HandlerEvent {
  return {
    rawUrl: "https://reserveinvestmentgroup.com/.netlify/functions/outbound-folk-webhook",
    rawQuery: "",
    path: "/.netlify/functions/outbound-folk-webhook",
    httpMethod: "POST",
    headers: {},
    multiValueHeaders: {},
    queryStringParameters: {},
    multiValueQueryStringParameters: {},
    body: "",
    isBase64Encoded: false,
    ...partial,
  } as HandlerEvent;
}

const CONTEXT = {} as HandlerContext;

type TestResponse = { statusCode: number; body?: string };

async function callFolkWebhook(event: HandlerEvent): Promise<TestResponse> {
  const res = await folkWebhookHandler(event, CONTEXT, () => undefined);
  return res as unknown as TestResponse;
}

describe("verifyFolkWebhookSignature (Standard Webhooks)", () => {
  const body = JSON.stringify({ type: "person.created", data: { id: "per_1" } });
  const id = "msg_test_1";
  const now = new Date("2026-11-12T15:00:00.000Z");
  const ts = String(Math.floor(now.getTime() / 1000));

  it("accepts a correctly signed, fresh delivery", () => {
    expect(
      verifyFolkWebhookSignature({ body, id, timestamp: ts, signature: signFolk(body, id, ts), secret: WEBHOOK_SECRET, now })
    ).toBe(true);
  });

  it("rejects a tampered body", () => {
    expect(
      verifyFolkWebhookSignature({
        body: `${body} `,
        id,
        timestamp: ts,
        signature: signFolk(body, id, ts),
        secret: WEBHOOK_SECRET,
        now,
      })
    ).toBe(false);
  });

  it("rejects a stale timestamp (replay guard)", () => {
    const stale = String(Math.floor(now.getTime() / 1000) - 3600);
    expect(
      verifyFolkWebhookSignature({ body, id, timestamp: stale, signature: signFolk(body, id, stale), secret: WEBHOOK_SECRET, now })
    ).toBe(false);
  });

  it("rejects missing pieces", () => {
    expect(verifyFolkWebhookSignature({ body, id, timestamp: ts, secret: WEBHOOK_SECRET, now })).toBe(false);
    expect(verifyFolkWebhookSignature({ body, id, timestamp: ts, signature: "v1,x", secret: undefined, now })).toBe(false);
  });
});

describe("outbound-folk-webhook handler", () => {
  it("401s an unverified delivery when the secret is configured", async () => {
    process.env.FOLK_WEBHOOK_SECRET = WEBHOOK_SECRET;
    const body = JSON.stringify({ type: "person.created", data: { id: "per_1" } });
    const res = await callFolkWebhook(
      makeEvent({
        body,
        headers: { "webhook-id": "msg_1", "webhook-timestamp": "1", "webhook-signature": "v1,bogus" },
      })
    );
    expect(res.statusCode).toBe(401);
  });

  it("accepts a verified person.created for the Website Leads group", async () => {
    process.env.FOLK_WEBHOOK_SECRET = WEBHOOK_SECRET;
    delete process.env.OUTBOUND_LIVE;
    const body = JSON.stringify({
      type: "person.created",
      data: {
        id: "per_fixture_1",
        firstName: "Alex",
        phones: ["+12165550101"],
        emails: ["alex@example.com"],
        groups: [{ id: FOLK_WEBSITE_LEADS_GROUP_ID }],
        createdAt: "2026-11-10T14:00:00.000Z",
        customFieldValues: {
          [FOLK_WEBSITE_LEADS_GROUP_ID]: {
            "Consent Status": "Granted",
            "Consent Timestamp": "2026-11-10",
            Line: "life",
          },
        },
      },
    });
    const ts = String(Math.floor(Date.now() / 1000));
    const res = await callFolkWebhook(
      makeEvent({
        body,
        headers: {
          "webhook-id": "msg_ok_1",
          "webhook-timestamp": ts,
          "webhook-signature": signFolk(body, "msg_ok_1", ts),
        },
      })
    );
    expect(res.statusCode).toBe(200);
    const parsed = JSON.parse(String(res.body)) as { ok: boolean; personId?: string; shadow?: boolean };
    expect(parsed.ok).toBe(true);
    expect(parsed.personId).toBe("per_fixture_1");
    expect(parsed.shadow).toBe(true);
  });

  it("ignores other event types", async () => {
    delete process.env.FOLK_WEBHOOK_SECRET;
    const res = await callFolkWebhook(
      makeEvent({ body: JSON.stringify({ type: "person.updated", data: { id: "per_1" } }) })
    );
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(String(res.body))).toMatchObject({ ignored: "person.updated" });
  });
});

const stubLead: SequenceLead = {
  personId: "p-stub",
  firstName: "Alex",
  phone: "+12165550101",
  line: "auto & home",
  consentStatus: "Granted",
  consentTimestamp: "2026-11-12",
  status: "Active",
  currentStep: 2,
  submittedAt: "2026-11-12T14:00:00.000Z",
  timezone: "America/New_York",
  stepSentAt: {},
};

describe("handleQuoInbound — reply detection stops the sequence", () => {
  it("a STOP applies the opt-out transition through the writer", async () => {
    const writer = new MockFolkWriter();
    const result = await handleQuoInbound(
      { from: "+12165550101", to: "+12162843615", body: "STOP" },
      { resolveLeadByPhone: async () => stubLead, writer },
      new Date("2026-11-12T15:00:00.000Z")
    );
    expect(result).toMatchObject({ handled: true, status: "Stopped - Opt-out" });
    expect(writer.updates).toHaveLength(1);
    expect(writer.updates[0]?.fields["Opt-out Flag"]).toBe("Yes");
    expect(writer.updates[0]?.fields["Opt-out Date"]).toBe("2026-11-12");
    expect(writer.notes[0]?.content).toContain("opt-out via text");
  });

  it("an unknown sender is logged and left alone", async () => {
    const writer = new MockFolkWriter();
    const result = await handleQuoInbound(
      { from: "+19995550199", to: "+12162843615", body: "who is this" },
      { resolveLeadByPhone: async () => null, writer }
    );
    expect(result.handled).toBe(false);
    expect(writer.updates).toHaveLength(0);
  });
});

describe("handleRetellCallEvent — call outcomes land in Folk", () => {
  it("a booked analysis stops the sequence and writes Last Call Outcome", async () => {
    const writer = new MockFolkWriter();
    const result = await handleRetellCallEvent(
      { event: "call_analyzed", callId: "call_1", personId: "p-stub", disposition: "booked", recordingUrl: "https://example.invalid/r.mp3" },
      { resolveLead: async () => stubLead, writer },
      new Date("2026-11-12T15:00:00.000Z")
    );
    expect(result).toMatchObject({ handled: true, disposition: "booked" });
    expect(writer.updates[0]?.fields["Sequence Status"]).toBe("Stopped - Booked");
    expect(writer.updates[0]?.fields["Last Call Outcome"]).toBe("booked");
    expect(writer.notes[0]?.content).toContain("Recording: https://example.invalid/r.mp3");
  });

  it("an event without a disposition is not applied", async () => {
    const writer = new MockFolkWriter();
    const result = await handleRetellCallEvent(
      { event: "call_ended", callId: "call_2", personId: "p-stub" },
      { resolveLead: async () => stubLead, writer }
    );
    expect(result).toMatchObject({ handled: false, reason: "no_disposition" });
    expect(writer.updates).toHaveLength(0);
  });

  it("a detected opt-out overrides a softer disposition and lands the extra post-call fields on the note", async () => {
    const writer = new MockFolkWriter();
    const result = await handleRetellCallEvent(
      {
        event: "call_analyzed",
        callId: "call_3",
        personId: "p-stub",
        disposition: "engaged",
        optoutDetected: true,
        callbackPreference: "weekday evenings",
        leadNotesForBethany: "Asked about the annuity checkup.",
      },
      { resolveLead: async () => stubLead, writer },
      new Date("2026-11-12T15:00:00.000Z")
    );
    expect(result).toMatchObject({ handled: true, disposition: "optout" });
    expect(writer.updates[0]?.fields["Sequence Status"]).toBe("Stopped - Opt-out");
    expect(writer.updates[0]?.fields["Opt-out Flag"]).toBe("Yes");
    expect(writer.notes[0]?.content).toContain("Callback preference: weekday evenings");
    expect(writer.notes[0]?.content).toContain("Notes for Bethany: Asked about the annuity checkup.");
  });

  it("booked / handoff flags fill in when the agent emitted no disposition string", async () => {
    const writer = new MockFolkWriter();
    const booked = await handleRetellCallEvent(
      { event: "call_analyzed", callId: "call_4", personId: "p-stub", booked: true },
      { resolveLead: async () => stubLead, writer },
      new Date("2026-11-12T15:00:00.000Z")
    );
    expect(booked).toMatchObject({ handled: true, disposition: "booked" });
    const handoff = await handleRetellCallEvent(
      { event: "call_analyzed", callId: "call_5", personId: "p-stub", handoffRequested: true },
      { resolveLead: async () => stubLead, writer },
      new Date("2026-11-12T15:00:00.000Z")
    );
    expect(handoff).toMatchObject({ handled: true, disposition: "human_requested" });
  });
});

describe("handleRetellCallEvent — W1 Loop Closer merge", () => {
  const w1For = (writer: MockFolkWriter, stageDraft?: () => Promise<string | null>) => ({
    writer,
    stageDraft: stageDraft ?? (async () => "draft_mock_001"),
    expectedAgentId: "agent_test",
  });
  const leadWithEmail = { ...stubLead, email: "alex@example.com" };
  // Friday 2026-12-11, noon ET.
  const FRIDAY = new Date("2026-12-11T17:00:00.000Z");

  it("extends the single note with the summary and stages task + draft", async () => {
    const writer = new MockFolkWriter();
    const result = await handleRetellCallEvent(
      {
        event: "call_analyzed",
        callId: "call_w1_1",
        agentId: "agent_test",
        personId: "p-stub",
        disposition: "engaged",
        callSummary: "Discussed the protection review; wants an evening callback.",
        callbackPreference: "2026-12-15",
      },
      { resolveLead: async () => leadWithEmail, writer, w1: w1For(writer) },
      FRIDAY
    );
    expect(result).toMatchObject({ handled: true, disposition: "engaged" });
    // ONE note — the merge never stacks a second W1 note.
    expect(writer.notes).toHaveLength(1);
    expect(writer.notes[0]?.content).toContain("Summary: Discussed the protection review");
    expect(writer.tasks).toHaveLength(1);
    expect(writer.tasks[0]?.input.title).toContain("Follow up: Alex (engaged)");
    expect(result.w1).toMatchObject({
      status: "AGENT-STAGED",
      folk_note_id: "nte_mock_001",
      folk_task_id: "tsk_mock_001",
      task_due_at: "2026-12-15",
      draft_status: "STAGED",
      gmail_draft_id: "draft_mock_001",
    });
  });

  it("defaults the task due date to the next business day", async () => {
    const writer = new MockFolkWriter();
    const result = await handleRetellCallEvent(
      { event: "call_analyzed", callId: "call_w1_2", agentId: "agent_test", personId: "p-stub", disposition: "engaged" },
      { resolveLead: async () => leadWithEmail, writer, w1: w1For(writer) },
      FRIDAY
    );
    // Friday Dec 11 ET -> Monday Dec 14.
    expect(result.w1?.task_due_at).toBe("2026-12-14");
  });

  it("refuses the draft on a detected opt-out but still stages the task", async () => {
    const writer = new MockFolkWriter();
    const stageDraft = vi.fn(async () => "draft_should_not_exist");
    const result = await handleRetellCallEvent(
      { event: "call_analyzed", callId: "call_w1_3", agentId: "agent_test", personId: "p-stub", disposition: "engaged", optoutDetected: true },
      { resolveLead: async () => leadWithEmail, writer, w1: w1For(writer, stageDraft) },
      FRIDAY
    );
    expect(result.w1).toMatchObject({ draft_status: "SKIPPED_OPTOUT", gmail_draft_id: null });
    expect(stageDraft).not.toHaveBeenCalled();
    expect(writer.tasks).toHaveLength(1);
  });

  it("skips staging (not the outcome write) on an agent mismatch", async () => {
    const writer = new MockFolkWriter();
    const result = await handleRetellCallEvent(
      { event: "call_analyzed", callId: "call_w1_4", agentId: "agent_other", personId: "p-stub", disposition: "booked" },
      { resolveLead: async () => leadWithEmail, writer, w1: w1For(writer) },
      FRIDAY
    );
    expect(result).toMatchObject({ handled: true, disposition: "booked" });
    expect(result.w1).toMatchObject({ status: "SKIPPED", reason: "agent_mismatch" });
    expect(writer.tasks).toHaveLength(0);
    expect(writer.notes).toHaveLength(1);
  });

  it("does not stage on call_ended", async () => {
    const writer = new MockFolkWriter();
    const result = await handleRetellCallEvent(
      { event: "call_ended", callId: "call_w1_5", agentId: "agent_test", personId: "p-stub", disposition: "booked" },
      { resolveLead: async () => leadWithEmail, writer, w1: w1For(writer) },
      FRIDAY
    );
    expect(result).toMatchObject({ handled: true, disposition: "booked" });
    expect(result.w1).toBeUndefined();
    expect(writer.tasks).toHaveLength(0);
  });

  it("skips the draft when the lead has no email", async () => {
    const writer = new MockFolkWriter();
    const result = await handleRetellCallEvent(
      { event: "call_analyzed", callId: "call_w1_6", agentId: "agent_test", personId: "p-stub", disposition: "engaged" },
      { resolveLead: async () => stubLead, writer, w1: w1For(writer) },
      FRIDAY
    );
    expect(result.w1).toMatchObject({ draft_status: "SKIPPED_NO_EMAIL" });
    expect(writer.tasks).toHaveLength(1);
  });
});
