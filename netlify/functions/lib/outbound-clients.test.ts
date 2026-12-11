import { afterEach, describe, expect, it, vi } from "vitest";
import {
  parseQuoInbound,
  quoSendSms,
} from "./outbound-quo";
import {
  parseRetellCallEvent,
  retellCreateCall,
  verifyRetellSignature,
} from "./outbound-retell";
import { createHmac } from "node:crypto";

// Shadow-mode proof for the two send legs: with OUTBOUND_LIVE unset
// (the phase-3a default), the clients must NEVER touch the network —
// every send becomes a shadow log. The live shapes are asserted with a
// stubbed fetch so phase 3b inherits verified request contracts.

const ENV_KEYS = [
  "OUTBOUND_LIVE",
  "QUO_API_KEY",
  "QUO_FROM_NUMBER",
  "RETELL_API_KEY",
  "RETELL_AGENT_ID",
  "RETELL_FROM_NUMBER",
] as const;
const ORIGINAL_ENV = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

function stubFetch(impl: (url: string, init?: RequestInit) => Promise<unknown>) {
  const fetchMock = vi.fn(impl as (url: string, init?: RequestInit) => Promise<Response>);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function jsonResponse(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as unknown as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    const original = ORIGINAL_ENV[key];
    if (original === undefined) delete process.env[key];
    else process.env[key] = original;
  }
});

describe("quoSendSms", () => {
  it("SHADOW (default): never calls the Quo API", async () => {
    delete process.env.OUTBOUND_LIVE;
    const fetchMock = stubFetch(async () => jsonResponse({}));
    const res = await quoSendSms({ to: "+12165550101", body: "hi", personId: "p1", step: "text1" });
    expect(res).toMatchObject({ ok: true, shadow: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("live mode posts the documented message shape from the published number", async () => {
    process.env.OUTBOUND_LIVE = "true";
    process.env.QUO_API_KEY = "quo-test-key";
    delete process.env.QUO_FROM_NUMBER;
    const fetchMock = stubFetch(async () => jsonResponse({ data: { id: "msg_123" } }));
    const res = await quoSendSms({ to: "+12165550101", body: "hello there", personId: "p1" });
    expect(res).toMatchObject({ ok: true, shadow: false, messageId: "msg_123" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openphone.com/v1/messages");
    expect((init.headers as Record<string, string>).Authorization).toBe("quo-test-key");
    const sent = JSON.parse(String(init.body)) as { from: string; to: string[]; content: string };
    expect(sent.from).toBe("+12162843615");
    expect(sent.to).toEqual(["+12165550101"]);
    expect(sent.content).toBe("hello there");
  });

  it("live mode without an API key fails closed, no fetch", async () => {
    process.env.OUTBOUND_LIVE = "true";
    delete process.env.QUO_API_KEY;
    const fetchMock = stubFetch(async () => jsonResponse({}));
    const res = await quoSendSms({ to: "+12165550101", body: "hi" });
    expect(res.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("retellCreateCall", () => {
  const callInput = {
    toNumber: "+12165550101",
    personId: "p1",
    step: "call1",
    attempt: 1,
    voicemailAllowed: false,
    firstName: "Alex",
    line: "auto & home",
  };

  it("SHADOW (default): never calls the Retell API", async () => {
    delete process.env.OUTBOUND_LIVE;
    const fetchMock = stubFetch(async () => jsonResponse({}));
    const res = await retellCreateCall(callInput);
    expect(res).toMatchObject({ ok: true, shadow: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("live mode without full config refuses to run", async () => {
    process.env.OUTBOUND_LIVE = "true";
    delete process.env.RETELL_API_KEY;
    delete process.env.RETELL_AGENT_ID;
    delete process.env.RETELL_FROM_NUMBER;
    const fetchMock = stubFetch(async () => jsonResponse({}));
    const res = await retellCreateCall(callInput);
    expect(res.ok).toBe(false);
    expect(res.error).toContain("not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("live mode shapes the create-phone-call request per §2.2/§5.3", async () => {
    process.env.OUTBOUND_LIVE = "true";
    process.env.RETELL_API_KEY = "retell-test-key";
    process.env.RETELL_AGENT_ID = "agent_test";
    process.env.RETELL_FROM_NUMBER = "+12165550199";
    const fetchMock = stubFetch(async () => jsonResponse({ call_id: "call_123" }));
    const res = await retellCreateCall(callInput);
    expect(res).toMatchObject({ ok: true, shadow: false, callId: "call_123" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.retellai.com/v2/create-phone-call");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer retell-test-key");
    const sent = JSON.parse(String(init.body)) as {
      from_number: string;
      to_number: string;
      agent_id: string;
      metadata: Record<string, unknown>;
      retell_llm_dynamic_variables: Record<string, string>;
    };
    expect(sent.from_number).toBe("+12165550199"); // the dedicated dialer number
    expect(sent.to_number).toBe("+12165550101");
    expect(sent.agent_id).toBe("agent_test");
    expect(sent.metadata.folk_person_id).toBe("p1");
    // Warm transfer always targets the published line (§2.2).
    expect(sent.metadata.warm_transfer_number).toBe("+12162843615");
    expect(sent.metadata.recording_enabled).toBe(true);
    expect(sent.retell_llm_dynamic_variables).toEqual({ first_name: "Alex", line: "auto & home" });
  });
});

describe("webhook payload parsers + signature", () => {
  it("parseQuoInbound reads an incoming message and rejects outgoing ones", () => {
    const inbound = parseQuoInbound({
      type: "message.received",
      data: {
        object: {
          id: "msg_1",
          direction: "incoming",
          from: "+12165550101",
          to: ["+12162843615"],
          body: "STOP",
        },
      },
    });
    expect(inbound).toMatchObject({ from: "+12165550101", body: "STOP" });
    expect(
      parseQuoInbound({
        type: "message.delivered",
        data: { object: { direction: "outgoing", from: "+12162843615", to: ["+12165550101"], body: "hi" } },
      })
    ).toBeNull();
    expect(parseQuoInbound(null)).toBeNull();
    expect(parseQuoInbound("junk")).toBeNull();
  });

  it("parseRetellCallEvent extracts the post-call disposition + Folk id", () => {
    const evt = parseRetellCallEvent({
      event: "call_analyzed",
      call: {
        call_id: "call_1",
        from_number: "+12165550199",
        to_number: "+12165550101",
        metadata: { folk_person_id: "p1" },
        call_analysis: { custom_analysis_data: { disposition: "booked" } },
        recording_url: "https://example.invalid/rec.mp3",
      },
    });
    expect(evt).toMatchObject({
      event: "call_analyzed",
      callId: "call_1",
      personId: "p1",
      disposition: "booked",
    });
    expect(parseRetellCallEvent({ event: "agent_updated" })).toBeNull();
  });

  it("parseRetellCallEvent extracts agent_id + call_summary (W1 merge fields)", () => {
    const evt = parseRetellCallEvent({
      event: "call_analyzed",
      call: {
        call_id: "call_2",
        agent_id: "agent_749d2dd9e2474711bff2d69f8b",
        metadata: { folk_person_id: "p2" },
        call_analysis: {
          call_summary: "Discussed the review; wants an evening callback.",
          custom_analysis_data: { disposition: "engaged" },
        },
      },
    });
    expect(evt).toMatchObject({
      agentId: "agent_749d2dd9e2474711bff2d69f8b",
      callSummary: "Discussed the review; wants an evening callback.",
    });
  });

  it("verifyRetellSignature accepts a correctly signed body only", () => {
    process.env.RETELL_API_KEY = "retell-signing-key";
    const body = JSON.stringify({ event: "call_ended", call: { call_id: "c1" } });
    const good = createHmac("sha256", "retell-signing-key").update(body).digest("hex");
    expect(verifyRetellSignature(body, good)).toBe(true);
    expect(verifyRetellSignature(body, "deadbeef")).toBe(false);
    expect(verifyRetellSignature(body, undefined)).toBe(false);
  });
});
