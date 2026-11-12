import { describe, expect, it } from "vitest";
import {
  applyTransitionToLead,
  classifyInboundSms,
  transitionForCallOutcome,
  transitionForSmsReply,
} from "./outbound-stops";
import type { SequenceLead } from "./outbound-engine";

const lead: SequenceLead = {
  personId: "p1",
  firstName: "Alex",
  phone: "+12165550101",
  line: "auto & home",
  consentStatus: "Granted",
  consentTimestamp: "2026-11-12",
  status: "Active",
  currentStep: 2,
  submittedAt: "2026-11-12T14:00:00.000Z",
  timezone: "America/New_York",
  stepSentAt: { text1: "2026-11-12T14:00:00.000Z", call1: "2026-11-12T14:05:00.000Z" },
};

const NOW = new Date("2026-11-12T15:00:00.000Z"); // 10:00 ET Nov 12

describe("classifyInboundSms", () => {
  it("bare STOP and friends are opt-outs", () => {
    for (const body of ["STOP", "stop", "Stop.", "UNSUBSCRIBE", "END", "quit"]) {
      expect(classifyInboundSms(body), body).toBe("optout");
    }
  });

  it("revocation in any reasonable form is an opt-out (§1.3.3)", () => {
    for (const body of [
      "Please stop calling me",
      "don't call me again",
      "Do not call this number",
      "not interested, remove me",
      "take me off your list",
      "no more texts please",
    ]) {
      expect(classifyInboundSms(body), body).toBe("optout");
    }
  });

  it("a wrong-number report is its own class", () => {
    expect(classifyInboundSms("you have the wrong number")).toBe("wrong_number");
    expect(classifyInboundSms("Wrong number, I never filled out any form")).toBe("wrong_number");
  });

  it("anything substantive is a reply — Bethany's now", () => {
    for (const body of [
      "how much does it cost?",
      "not interested",
      "call me at 3 tomorrow",
      "just researching right now",
      "morning works better",
    ]) {
      expect(classifyInboundSms(body), body).toBe("reply");
    }
  });
});

describe("transitionForSmsReply", () => {
  it("opt-out sets the Folk flag + date the same day and stops everything", () => {
    const t = transitionForSmsReply(lead, "STOP", NOW);
    expect(t.status).toBe("Stopped - Opt-out");
    expect(t.folkFields["Sequence Status"]).toBe("Stopped - Opt-out");
    expect(t.folkFields["Opt-out Flag"]).toBe("Yes");
    expect(t.folkFields["Opt-out Date"]).toBe("2026-11-12");
    const next = applyTransitionToLead(lead, t);
    expect(next.status).toBe("Stopped - Opt-out");
    expect(next.optoutFlag).toBe("Yes");
  });

  it("a reply stops the sequence without an opt-out flag", () => {
    const t = transitionForSmsReply(lead, "how much does it cost?", NOW);
    expect(t.status).toBe("Stopped - Reply");
    expect(t.folkFields["Opt-out Flag"]).toBeUndefined();
    expect(t.suppressNumber).toBe(false);
  });

  it("a wrong number suppresses the number and closes the record", () => {
    const t = transitionForSmsReply(lead, "wrong number", NOW);
    expect(t.reason).toBe("wrong_number");
    expect(t.suppressNumber).toBe(true);
  });
});

describe("transitionForCallOutcome", () => {
  it("booked stops as Stopped - Booked and always writes Last Call Outcome", () => {
    const r = transitionForCallOutcome(lead, { disposition: "booked" }, NOW);
    expect(r.transition?.status).toBe("Stopped - Booked");
    expect(r.folkFields["Sequence Status"]).toBe("Stopped - Booked");
    expect(r.folkFields["Last Call Outcome"]).toBe("booked");
  });

  it("engaged beyond hello hands the lead to a human (Stopped - Reply)", () => {
    const r = transitionForCallOutcome(lead, { disposition: "engaged" }, NOW);
    expect(r.transition?.status).toBe("Stopped - Reply");
    expect(r.transition?.reason).toBe("call_engaged");
  });

  it("a human request stops and flags urgent", () => {
    const r = transitionForCallOutcome(lead, { disposition: "human_requested" }, NOW);
    expect(r.transition?.status).toBe("Stopped - Reply");
    expect(r.transition?.urgent).toBe(true);
  });

  it("spoken revocation sets the opt-out flag + date and flags urgent (§1.3.3)", () => {
    const r = transitionForCallOutcome(lead, { disposition: "optout" }, NOW);
    expect(r.transition?.status).toBe("Stopped - Opt-out");
    expect(r.transition?.urgent).toBe(true);
    expect(r.folkFields["Opt-out Flag"]).toBe("Yes");
    expect(r.folkFields["Opt-out Date"]).toBe("2026-11-12");
  });

  it("no-answer and voicemail outcomes do NOT stop the sequence", () => {
    for (const disposition of ["no_answer", "voicemail_left"] as const) {
      const r = transitionForCallOutcome(lead, { disposition }, NOW);
      expect(r.transition, disposition).toBeUndefined();
      expect(r.folkFields["Sequence Status"]).toBeUndefined();
      expect(r.folkFields["Last Call Outcome"]).toBe(disposition);
    }
  });

  it("a wrong number on a call suppresses and closes", () => {
    const r = transitionForCallOutcome(lead, { disposition: "wrong_number" }, NOW);
    expect(r.transition?.suppressNumber).toBe(true);
  });
});
