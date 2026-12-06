import { afterEach, describe, expect, it, vi } from "vitest";
import type { HandlerContext, HandlerEvent } from "@netlify/functions";
import {
  buildIntakeLead,
  normalizePhone,
  parseIntakePayload,
  processIntakeLead,
  sourceLabelFor,
  type IntakeDeps,
} from "./lib/outbound-intake";
import { handler as intakeHandler } from "./lead-intake";
import type { FolkPerson } from "./lib/folk";
import type { RetellCallResult } from "./lib/outbound-retell";

// Intake gates + source traceability. All deps are fakes: no network,
// no Folk, no Retell. The call leg is asserted through the injected
// placeCall, including the source it carries.

const ENV_KEYS = ["LEAD_INTAKE_SECRET", "OUTBOUND_LIVE"] as const;
const ORIGINAL_ENV = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

afterEach(() => {
  for (const key of ENV_KEYS) {
    const original = ORIGINAL_ENV[key];
    if (original === undefined) delete process.env[key];
    else process.env[key] = original;
  }
});

describe("normalizePhone", () => {
  it("normalizes US formats to E.164", () => {
    expect(normalizePhone("(216) 555-0101")).toBe("+12165550101");
    expect(normalizePhone("2165550101")).toBe("+12165550101");
    expect(normalizePhone("+1 216-555-0101")).toBe("+12165550101");
  });
  it("rejects non-dialable input", () => {
    expect(normalizePhone("555-0101")).toBeNull();
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
    expect(normalizePhone("+44 20 7946 0958")).toBeNull();
  });
});

describe("sourceLabelFor", () => {
  it("labels the fixed channels and vendors", () => {
    expect(sourceLabelFor("website")).toBe("Website");
    expect(sourceLabelFor("social_ad")).toBe("Social Ad");
    expect(sourceLabelFor("neighborhood_program")).toBe("Neighborhood Program");
    expect(sourceLabelFor("mail_qr")).toBe("Mail QR");
    expect(sourceLabelFor("vendor:acme-leads")).toBe("Vendor: acme-leads");
    expect(sourceLabelFor("vendor:", "Acme Leads")).toBe("Vendor: Acme Leads");
  });
  it("rejects scraped/free-site style sources", () => {
    expect(sourceLabelFor("scraped_list")).toBeNull();
    expect(sourceLabelFor("direct_mail_list")).toBeNull();
    expect(sourceLabelFor("vendor:")).toBeNull();
  });
});

describe("buildIntakeLead gates", () => {
  const base = { firstName: "Alex", phone: "216-555-0101", source: "website", consent: true };

  it("accepts a consented website lead", () => {
    const built = buildIntakeLead(base);
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.lead.phoneE164).toBe("+12165550101");
      expect(built.lead.sourceLabel).toBe("Website");
    }
  });

  it("rejects without explicit consent", () => {
    expect(buildIntakeLead({ ...base, consent: false })).toMatchObject({ ok: false, error: "consent_required" });
    expect(buildIntakeLead({ ...base, consent: "yes" })).toMatchObject({ ok: false, error: "consent_required" });
    expect(buildIntakeLead({ ...base, consent: undefined })).toMatchObject({ ok: false, error: "consent_required" });
  });

  it("rejects an unknown source and a bad phone", () => {
    expect(buildIntakeLead({ ...base, source: "scraped_list" })).toMatchObject({ ok: false, error: "unknown_source" });
    expect(buildIntakeLead({ ...base, phone: "123" })).toMatchObject({ ok: false, error: "valid_phone_required" });
  });

  it("vendor leads require the vendor name AND an opt-in attestation", () => {
    expect(buildIntakeLead({ ...base, source: "vendor:" })).toMatchObject({
      ok: false,
      error: "vendor_name_required",
    });
    expect(buildIntakeLead({ ...base, source: "vendor:acme" })).toMatchObject({
      ok: false,
      error: "vendor_attestation_required",
    });
    const ok = buildIntakeLead({
      ...base,
      source: "vendor:acme",
      optInAttestation: "Acme collected TCPA consent on 2026-12-01 via its web form.",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.lead.vendorName).toBe("acme");
      expect(ok.lead.sourceLabel).toBe("Vendor: acme");
    }
  });

  it("splits a full name when first/last are absent", () => {
    const built = buildIntakeLead({ name: "Alex Rivera", phone: "2165550101", source: "social_ad", consent: true });
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.lead.firstName).toBe("Alex");
      expect(built.lead.lastName).toBe("Rivera");
      expect(built.lead.sourceLabel).toBe("Social Ad");
    }
  });
});

type CapturedCall = Parameters<IntakeDeps["placeCall"]>[0];

function makeDeps() {
  const created: Array<Parameters<IntakeDeps["createPerson"]>[0]> = [];
  const updates: Array<{ fields: Record<string, Record<string, unknown>> }> = [];
  const notes: string[] = [];
  const calls: CapturedCall[] = [];
  const person = { id: "per_intake_1" } as FolkPerson;
  const deps: IntakeDeps = {
    findPersonByEmail: async () => null,
    findPersonByPhone: async () => null,
    createPerson: async (input) => {
      created.push(input);
      return person;
    },
    updatePerson: async (_person, input) => {
      updates.push({ fields: input.customFieldValues ?? {} });
      return true;
    },
    createNote: async (_personId, content) => {
      notes.push(content);
      return true;
    },
    placeCall: async (input): Promise<RetellCallResult> => {
      calls.push(input);
      return { ok: true, shadow: true, callId: "shadow" };
    },
  };
  return { deps, created, updates, notes, calls, person };
}

const NOW = new Date("2026-12-05T15:00:00.000Z");

describe("processIntakeLead — CRM stamp + trigger", () => {
  it("stamps Lead Source label + key on the Folk record and carries source into the call", async () => {
    const { deps, created, notes, calls } = makeDeps();
    const built = buildIntakeLead({
      firstName: "Alex",
      email: "alex@example.com",
      phone: "216-555-0101",
      source: "neighborhood_program",
      consent: true,
    });
    if (!built.ok) throw new Error("build failed");
    const result = await processIntakeLead(built.lead, deps, { now: NOW });
    expect(result).toMatchObject({ personId: "per_intake_1", called: true, shadow: true });
    const fields = created[0]?.customFieldValues?.["grp_1a8efb94-b81f-4182-beac-e439d1ddf681"];
    expect(fields?.["Lead Source"]).toBe("Neighborhood Program");
    expect(fields?.["Lead Source Key"]).toBe("neighborhood_program");
    expect(fields?.["Consent Status"]).toBe("Granted");
    expect(fields?.["Consent Timestamp"]).toBe("2026-12-05");
    expect(notes[0]).toContain("source key: neighborhood_program");
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      toNumber: "+12165550101",
      source: "neighborhood_program",
      sourceLabel: "Neighborhood Program",
    });
  });

  it("vendor leads record the attestation on the note and label the record", async () => {
    const { deps, created, notes } = makeDeps();
    const built = buildIntakeLead({
      firstName: "Sam",
      phone: "2165550102",
      source: "vendor:acme",
      consent: true,
      optInAttestation: "Acme collected consent 2026-12-01.",
    });
    if (!built.ok) throw new Error("build failed");
    await processIntakeLead(built.lead, deps, { now: NOW });
    const fields = created[0]?.customFieldValues?.["grp_1a8efb94-b81f-4182-beac-e439d1ddf681"];
    expect(fields?.["Lead Source"]).toBe("Vendor: acme");
    expect(fields?.["Lead Source Key"]).toBe("vendor:acme");
    expect(notes[0]).toContain("Opt-in attestation on file");
    expect(notes[0]).toContain("Acme collected consent 2026-12-01.");
  });

  it("the website fast path stamps only the source key on the existing record", async () => {
    const { deps, updates, calls, person } = makeDeps();
    const built = buildIntakeLead({
      firstName: "Alex",
      email: "alex@example.com",
      phone: "216-555-0101",
      source: "website",
      consent: true,
    });
    if (!built.ok) throw new Error("build failed");
    const result = await processIntakeLead(built.lead, deps, { existingPerson: person, now: NOW });
    expect(result.personId).toBe("per_intake_1");
    const fields = updates[0]?.fields["grp_1a8efb94-b81f-4182-beac-e439d1ddf681"];
    expect(fields).toEqual({ "Lead Source Key": "website" });
    expect(calls[0]).toMatchObject({ source: "website", sourceLabel: "Website" });
  });

  it("Medicare-line leads are recorded but never called (§6.5)", async () => {
    const { deps, notes, calls } = makeDeps();
    const built = buildIntakeLead({
      firstName: "Alex",
      phone: "216-555-0101",
      source: "website",
      consent: true,
      line: "Medicare",
    });
    if (!built.ok) throw new Error("build failed");
    const result = await processIntakeLead(built.lead, deps, { now: NOW });
    expect(result).toMatchObject({ called: false, reason: "medicare_excluded" });
    expect(calls).toHaveLength(0);
    expect(notes.some((n) => n.includes("Medicare line"))).toBe(true);
  });
});

describe("lead-intake handler", () => {
  function makeEvent(partial: Partial<HandlerEvent>): HandlerEvent {
    return {
      rawUrl: "https://reserveinvestmentgroup.com/.netlify/functions/lead-intake",
      rawQuery: "",
      path: "/.netlify/functions/lead-intake",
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

  it("GET health reports mode without a lead", async () => {
    delete process.env.OUTBOUND_LIVE;
    const res = (await intakeHandler(makeEvent({ httpMethod: "GET" }), CONTEXT, () => undefined)) as {
      statusCode: number;
      body?: string;
    };
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(String(res.body))).toMatchObject({ ok: true, function: "lead-intake", live: false });
  });

  it("POST 503s while LEAD_INTAKE_SECRET is unset", async () => {
    delete process.env.LEAD_INTAKE_SECRET;
    const res = (await intakeHandler(makeEvent({ body: "{}" }), CONTEXT, () => undefined)) as {
      statusCode: number;
    };
    expect(res.statusCode).toBe(503);
  });

  it("POST 401s without the channel secret and 400s a consent-less payload", async () => {
    process.env.LEAD_INTAKE_SECRET = "test-secret";
    const noAuth = (await intakeHandler(makeEvent({ body: "{}" }), CONTEXT, () => undefined)) as {
      statusCode: number;
    };
    expect(noAuth.statusCode).toBe(401);
    const badPayload = (await intakeHandler(
      makeEvent({
        headers: { "x-lead-intake-secret": "test-secret" },
        body: JSON.stringify({ firstName: "Alex", phone: "2165550101", source: "website" }),
      }),
      CONTEXT,
      () => undefined
    )) as { statusCode: number; body?: string };
    expect(badPayload.statusCode).toBe(400);
    expect(JSON.parse(String(badPayload.body))).toMatchObject({ ok: false, error: "consent_required" });
  });
});

describe("parseIntakePayload", () => {
  it("accepts snake_case channel payloads", () => {
    const parsed = parseIntakePayload({
      first_name: "Alex",
      phone: "(216) 555-0101",
      source: "social_ad",
      consent: true,
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.lead.source).toBe("social_ad");
  });
  it("rejects non-objects", () => {
    expect(parseIntakePayload("nope")).toMatchObject({ ok: false, error: "invalid_payload" });
    expect(vi).toBeDefined();
  });
});
