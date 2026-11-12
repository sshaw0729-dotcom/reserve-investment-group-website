import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HandlerContext, HandlerEvent } from "@netlify/functions";
import { handler } from "./submit-lead";
import { FOLK_WEBSITE_LEADS_GROUP_ID } from "./lib/folk";

// §6.4 consent-field writes (outbound follow-up workflow spec). The Folk
// API is stubbed at the fetch layer, following lib/turnstile.test.ts:
// every Folk call is captured so the customFieldValues payload that
// would land on the record can be asserted exactly.

const ENV_KEYS = [
  "FOLK_API_KEY",
  "TURNSTILE_SECRET_KEY",
  "NEXT_PUBLIC_SITE_URL",
  "MS_GRAPH_SEND_AS_MAILBOX",
  "MS_GRAPH_FROM_ALIAS",
] as const;
const ORIGINAL_ENV = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

type FetchCall = { url: string; init?: RequestInit };

function jsonResponse(body: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function stubFolkFetch() {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    const u = String(url);
    if (u.startsWith("https://api.folk.app/v1/people") && init?.method === "POST") {
      return jsonResponse({ data: { id: "per_test_1" } });
    }
    if (u.startsWith("https://api.folk.app/v1/people")) {
      return jsonResponse({ data: { items: [] } });
    }
    if (u === "https://api.folk.app/v1/notes" && init?.method === "POST") {
      return jsonResponse({ data: { id: "note_test_1" } });
    }
    throw new Error(`unexpected fetch in submit-lead test: ${u}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

function createPersonCall(calls: FetchCall[]) {
  return calls.find((call) => call.url === "https://api.folk.app/v1/people" && call.init?.method === "POST");
}

function createdFieldValues(calls: FetchCall[]): Record<string, unknown> {
  const call = createPersonCall(calls);
  if (!call) throw new Error("expected a Folk person-create call");
  const body = JSON.parse(String(call.init?.body)) as {
    customFieldValues?: Record<string, Record<string, unknown>>;
  };
  return body.customFieldValues?.[FOLK_WEBSITE_LEADS_GROUP_ID] ?? {};
}

const BASE_PAYLOAD = {
  firstName: "Jane",
  lastName: "Doe",
  email: "jane@example.com",
  phone: "2165550100",
  preferredContactMethod: "email",
  consent: true,
  website: "",
  turnstileToken: "",
};

async function submit(payload: Record<string, unknown>): Promise<{ statusCode: number }> {
  const event = {
    httpMethod: "POST",
    headers: {},
    body: JSON.stringify(payload),
  } as unknown as HandlerEvent;
  const res = await handler(event, {} as HandlerContext);
  return res as unknown as { statusCode: number };
}

beforeEach(() => {
  process.env.FOLK_API_KEY = "test-folk-key";
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.MS_GRAPH_SEND_AS_MAILBOX;
  delete process.env.MS_GRAPH_FROM_ALIAS;
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    const original = ORIGINAL_ENV[key];
    if (original === undefined) delete process.env[key];
    else process.env[key] = original;
  }
});

describe("submit-lead §6.4 consent fields", () => {
  it("writes Granted consent, timestamp, form URL and line on a generic LeadForm submission", async () => {
    const calls = stubFolkFetch();
    const res = await submit({
      ...BASE_PAYLOAD,
      formId: "contact",
      pageSlug: "/contact/",
      areaOfInterest: "life-insurance",
    });
    expect(res.statusCode).toBe(200);
    const fields = createdFieldValues(calls);
    expect(fields["Consent Status"]).toBe("Granted");
    expect(fields["Consent Timestamp"]).toBe(new Date().toISOString().slice(0, 10));
    expect(fields["Consent Form URL"]).toBe("https://reserveinvestmentgroup.com/contact/");
    expect(fields["Line"]).toBe("life");
  });

  it("maps a quote worksheet to its SMS line and keeps its existing fields", async () => {
    const calls = stubFolkFetch();
    const res = await submit({
      ...BASE_PAYLOAD,
      formId: "quote-auto",
      pageSlug: "/quote/auto/",
      areaOfInterest: "other",
      quoteData: [],
    });
    expect(res.statusCode).toBe(200);
    const fields = createdFieldValues(calls);
    expect(fields["Consent Status"]).toBe("Granted");
    expect(fields["Consent Form URL"]).toBe("https://reserveinvestmentgroup.com/quote/auto/");
    expect(fields["Line"]).toBe("auto & home");
    expect(fields["Lead Source"]).toBe("Website Quote Worksheet");
    expect(fields["Offer Interest"]).toBe("Auto Insurance Quote Worksheet");
  });

  it("writes the exact Medicare line token for the health worksheet (§1.1 routing value)", async () => {
    const calls = stubFolkFetch();
    const res = await submit({
      ...BASE_PAYLOAD,
      formId: "quote-health",
      pageSlug: "/quote/health/",
      areaOfInterest: "other",
      quoteData: [],
    });
    expect(res.statusCode).toBe(200);
    expect(createdFieldValues(calls)["Line"]).toBe("Medicare");
  });

  it("maps the Annuity Checkup application to the annuity checkup line", async () => {
    const calls = stubFolkFetch();
    const res = await submit({
      ...BASE_PAYLOAD,
      formId: "annuity-checkup-apply",
      pageSlug: "/annuity-checkup/apply/",
      areaOfInterest: "other",
      checkupData: {},
    });
    expect(res.statusCode).toBe(200);
    const fields = createdFieldValues(calls);
    expect(fields["Consent Status"]).toBe("Granted");
    expect(fields["Line"]).toBe("annuity checkup");
  });

  it("never creates a Folk record — Granted or otherwise — when the checkbox is unchecked", async () => {
    const calls = stubFolkFetch();
    const res = await submit({
      ...BASE_PAYLOAD,
      consent: false,
      formId: "contact",
      pageSlug: "/contact/",
      areaOfInterest: "life-insurance",
    });
    expect(res.statusCode).toBe(400);
    expect(createPersonCall(calls)).toBeUndefined();
    expect(calls.filter((call) => call.url.includes("api.folk.app"))).toHaveLength(0);
  });
});
