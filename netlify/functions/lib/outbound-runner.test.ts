import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildShadowFixtures } from "./outbound-fixtures";
import { MockFolkWriter } from "./outbound-folk-writer";
import { liveDeps, runLeadOnce, runOutboundTick, type RunnerDeps } from "./outbound-runner";
import {
  applyTransitionToLead,
  transitionForSmsReply,
} from "./outbound-stops";
import type { SequenceLead } from "./outbound-engine";

// The shadow harness: full simulated runs over fixture records with
// the real (shadow-gated) clients and a mock Folk writer. A fetch stub
// that throws proves the whole harness performs ZERO network calls —
// hence zero production Folk writes and zero real sends.

const ORIGINAL_LIVE = process.env.OUTBOUND_LIVE;

function masterFixture(overrides: Partial<SequenceLead> = {}): SequenceLead {
  return {
    personId: "fixture-happy-path",
    firstName: "Alex",
    phone: "+12165550101",
    line: "auto & home",
    consentStatus: "Granted",
    consentTimestamp: "2026-11-12",
    status: "Active",
    currentStep: 0,
    submittedAt: "2026-11-12T14:00:00.000Z", // Thu 09:00 ET
    timezone: "America/New_York",
    stepSentAt: {},
    ...overrides,
  };
}

let writer: MockFolkWriter;
let deps: RunnerDeps;

beforeEach(() => {
  delete process.env.OUTBOUND_LIVE; // shadow is the default — pin it
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("network is forbidden in the shadow harness");
    })
  );
  writer = new MockFolkWriter();
  deps = liveDeps(writer);
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (ORIGINAL_LIVE === undefined) delete process.env.OUTBOUND_LIVE;
  else process.env.OUTBOUND_LIVE = ORIGINAL_LIVE;
});

async function tick(lead: SequenceLead, iso: string) {
  return runLeadOnce(lead, new Date(iso), deps);
}

describe("happy path — full master sequence across 10 days", () => {
  it("fires text1, call1, text2, call2, text3, call3, text4, closeout — then Complete", async () => {
    let lead = masterFixture();
    const fired: string[] = [];
    const plan: Array<[string, string]> = [
      ["2026-11-12T14:00:30.000Z", "text1"],
      // Text 1 fired at 14:00:30, so the minute-5 call is due 14:05:30.
      ["2026-11-12T14:05:30.000Z", "call1"],
      ["2026-11-13T15:00:00.000Z", "text2"],
      ["2026-11-14T15:00:00.000Z", "call2"],
      ["2026-11-15T15:00:00.000Z", "text3"],
      ["2026-11-17T15:00:00.000Z", "call3"],
      ["2026-11-19T15:00:00.000Z", "text4"],
      ["2026-11-22T15:00:00.000Z", "closeout"],
    ];
    for (const [iso, expectedStep] of plan) {
      const result = await tick(lead, iso);
      lead = result.lead;
      expect(
        result.decision.kind === "send_text" || result.decision.kind === "place_call",
        `${expectedStep} at ${iso}`
      ).toBe(true);
      if (result.decision.kind === "send_text" || result.decision.kind === "place_call") {
        expect(result.decision.step).toBe(expectedStep);
        fired.push(result.decision.step);
      }
    }
    expect(fired).toEqual(["text1", "call1", "text2", "call2", "text3", "call3", "text4", "closeout"]);
    expect(lead.status).toBe("Complete");
    expect(lead.currentStep).toBe(8);

    // The Folk writes the sequence WOULD have made: a step/status
    // update + a §6.6 note per touch, ending at Complete.
    expect(writer.updates).toHaveLength(8);
    expect(writer.updates[0]?.fields).toEqual({ "Sequence Step": 1, "Sequence Status": "Active" });
    expect(writer.updates[7]?.fields).toEqual({ "Sequence Step": 8, "Sequence Status": "Complete" });
    expect(writer.notes).toHaveLength(8);
    expect(writer.notes[0]?.content).toContain("text sent (step text1");
    expect(writer.notes[7]?.content).toContain("closing the loop");

    // And after completion, ticks are inert.
    const after = await tick(lead, "2026-11-23T15:00:00.000Z");
    expect(after.decision).toMatchObject({ kind: "skip", reason: "complete" });
    expect(writer.updates).toHaveLength(8);
  });

  it("the minute-5 call does not fire early", async () => {
    let lead = masterFixture();
    lead = (await tick(lead, "2026-11-12T14:00:30.000Z")).lead;
    const early = await tick(lead, "2026-11-12T14:03:00.000Z");
    expect(early.decision).toMatchObject({ kind: "wait", reason: "not_due" });
    expect(writer.updates).toHaveLength(1); // only Text 1's write
  });
});

describe("window + consent discipline", () => {
  it("after-hours submit defers to 8:00 AM — nothing fires at 2 AM", async () => {
    let lead = masterFixture({ submittedAt: "2026-11-12T07:00:00.000Z" }); // 02:00 ET
    const night = await tick(lead, "2026-11-12T07:05:00.000Z");
    expect(night.decision).toMatchObject({ kind: "wait", reason: "outside_window" });
    expect(writer.updates).toHaveLength(0);
    expect(writer.notes).toHaveLength(0);
    lead = night.lead;
    const morning = await tick(lead, "2026-11-12T13:00:00.000Z"); // 08:00 ET
    expect(morning.decision.kind).toBe("send_text");
  });

  it("consent-missing records are skipped with zero writes", async () => {
    const lead = masterFixture({ consentStatus: "Not given", consentTimestamp: undefined });
    const result = await tick(lead, "2026-11-12T14:00:30.000Z");
    expect(result.decision).toMatchObject({ kind: "skip", reason: "no_consent" });
    expect(writer.updates).toHaveLength(0);
    expect(writer.notes).toHaveLength(0);
  });

  it("Medicare records are excluded at every tick, forever", async () => {
    let lead = masterFixture({ line: "Medicare" });
    for (const iso of [
      "2026-11-12T14:00:30.000Z",
      "2026-11-13T15:00:00.000Z",
      "2026-11-19T15:00:00.000Z",
      "2026-11-22T15:00:00.000Z",
    ]) {
      const result = await tick(lead, iso);
      lead = result.lead;
      expect(result.decision).toMatchObject({ kind: "skip", reason: "medicare_excluded" });
    }
    expect(writer.updates).toHaveLength(0);
    expect(writer.notes).toHaveLength(0);
  });
});

describe("stop rules end the machine mid-sequence", () => {
  it("an opt-out after Text 1 + call 1 stops everything (§1.3.3)", async () => {
    let lead = masterFixture();
    lead = (await tick(lead, "2026-11-12T14:00:30.000Z")).lead;
    lead = (await tick(lead, "2026-11-12T14:05:30.000Z")).lead;
    expect(lead.currentStep).toBe(2); // both Text 1 and the minute-5 call fired
    const writesBefore = writer.updates.length;

    const transition = transitionForSmsReply(lead, "STOP", new Date("2026-11-12T16:00:00.000Z"));
    lead = applyTransitionToLead(lead, transition);

    const result = await tick(lead, "2026-11-13T15:00:00.000Z");
    expect(result.decision.kind).toBe("skip");
    expect(writer.updates).toHaveLength(writesBefore); // no further writes, no further touches
  });

  it("a substantive reply stops the sequence for Bethany (§1.3.1)", async () => {
    let lead = masterFixture();
    lead = (await tick(lead, "2026-11-12T14:00:30.000Z")).lead;
    const transition = transitionForSmsReply(
      lead,
      "how much does it cost?",
      new Date("2026-11-12T15:30:00.000Z")
    );
    lead = applyTransitionToLead(lead, transition);
    const result = await tick(lead, "2026-11-12T14:05:00.000Z");
    expect(result.decision).toMatchObject({ kind: "skip", reason: "stopped" });
  });
});

describe("scheduler fixtures sweep (outbound-sequence-tick's shadow path)", () => {
  it("ticks the four fixtures: two first texts fire, Medicare + no-consent are skipped", async () => {
    const now = new Date("2026-11-12T14:00:30.000Z"); // 09:00 ET; fixtures submitted 2 min earlier
    const fixtures = buildShadowFixtures(now);
    const { leads, entries } = await runOutboundTick(fixtures, now, deps);
    const byId = new Map(leads.map((l) => [l.personId, l]));

    expect(byId.get("fixture-happy-path")?.currentStep).toBe(1);
    expect(byId.get("fixture-annuity-tier-a")?.currentStep).toBe(1);
    expect(byId.get("fixture-medicare")?.currentStep).toBe(0);
    expect(byId.get("fixture-no-consent")?.currentStep).toBe(0);

    const actionsFor = (personId: string) =>
      entries.filter((e) => e.personId === personId).map((e) => e.action);
    expect(actionsFor("fixture-happy-path")).toContain("sms_sent");
    expect(actionsFor("fixture-annuity-tier-a")).toContain("sms_sent");
    expect(actionsFor("fixture-medicare")).toContain("skip");
    expect(actionsFor("fixture-no-consent")).toContain("skip");

    // Exactly two leads produced Folk writes (one step update + one note each).
    expect(writer.updates).toHaveLength(2);
    expect(writer.notes).toHaveLength(2);
  });
});

describe("Tier A empty-token hold (§2.1)", () => {
  it("holds for Bethany, sends nothing, does not advance — then fires once the field exists", async () => {
    let lead = masterFixture({
      personId: "fixture-annuity-tier-a",
      firstName: "Grace",
      line: "annuity checkup",
      submittedAt: "2026-11-13T14:00:00.000Z",
      consentTimestamp: "2026-11-13",
      tier: "A",
      bestTime: "weekday mornings",
      concern: undefined, // the empty token
    });

    const held = await tick(lead, "2026-11-13T14:00:30.000Z");
    expect(held.decision).toMatchObject({ kind: "hold", reason: "missing_token" });
    expect(held.lead.currentStep).toBe(0); // not advanced
    expect(writer.updates).toHaveLength(0); // no step write
    expect(writer.notes).toHaveLength(1);
    expect(writer.notes[0]?.content).toContain("HELD for Bethany");
    expect(writer.notes[0]?.content).toContain("[concern]");

    lead = { ...held.lead, concern: "the fees on my current contract" };
    const fired = await tick(lead, "2026-11-13T14:01:00.000Z");
    expect(fired.decision.kind).toBe("send_text");
    if (fired.decision.kind === "send_text") {
      expect(fired.decision.body).toContain("you flagged the fees on my current contract");
    }
  });
});
