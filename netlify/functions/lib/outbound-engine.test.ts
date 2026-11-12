import { describe, expect, it } from "vitest";
import {
  planNextAction,
  type SequenceLead,
} from "./outbound-engine";

// All clock times are UTC; America/New_York is EST (UTC-5) in November.
// Thu 2026-11-12 14:00Z = 09:00 ET.

function masterLead(overrides: Partial<SequenceLead> = {}): SequenceLead {
  return {
    personId: "p-master",
    firstName: "Alex",
    phone: "+12165550101",
    line: "auto & home",
    consentStatus: "Granted",
    consentTimestamp: "2026-11-12",
    status: "Active",
    currentStep: 0,
    submittedAt: "2026-11-12T14:00:00.000Z",
    timezone: "America/New_York",
    stepSentAt: {},
    ...overrides,
  };
}

function annuityLead(overrides: Partial<SequenceLead> = {}): SequenceLead {
  return {
    personId: "p-annuity",
    firstName: "Grace",
    phone: "+12165550104",
    line: "annuity checkup",
    consentStatus: "Granted",
    consentTimestamp: "2026-11-13",
    status: "Active",
    currentStep: 0,
    // Fri 2026-11-13 09:00 ET — a Friday, for business-day math.
    submittedAt: "2026-11-13T14:00:00.000Z",
    timezone: "America/New_York",
    tier: "A",
    concern: "the fees on my current contract",
    bestTime: "weekday mornings",
    stepSentAt: {},
    ...overrides,
  };
}

const at = (iso: string) => new Date(iso);

describe("hard gates", () => {
  it("Medicare records never enter the engine (§6.5)", () => {
    const d = planNextAction(masterLead({ line: "Medicare" }), at("2026-11-12T14:00:30.000Z"));
    expect(d).toMatchObject({ kind: "skip", reason: "medicare_excluded" });
  });

  it("no consent = no automation, ever (§1.1)", () => {
    expect(
      planNextAction(masterLead({ consentStatus: "Not given" }), at("2026-11-12T14:00:30.000Z"))
    ).toMatchObject({ kind: "skip", reason: "no_consent" });
    expect(
      planNextAction(
        masterLead({ consentTimestamp: undefined }),
        at("2026-11-12T14:00:30.000Z")
      )
    ).toMatchObject({ kind: "skip", reason: "no_consent" });
  });

  it("opted-out records are never touched (§1.3.3)", () => {
    expect(
      planNextAction(masterLead({ optoutFlag: "Yes" }), at("2026-11-12T14:00:30.000Z"))
    ).toMatchObject({ kind: "skip", reason: "opted_out" });
  });

  it("stopped and complete records are skipped", () => {
    expect(
      planNextAction(masterLead({ status: "Stopped - Reply" }), at("2026-11-12T14:00:30.000Z"))
    ).toMatchObject({ kind: "skip", reason: "stopped" });
    expect(
      planNextAction(masterLead({ status: "Complete" }), at("2026-11-12T14:00:30.000Z"))
    ).toMatchObject({ kind: "skip", reason: "complete" });
  });

  it("a fully-advanced cadence reports complete", () => {
    expect(planNextAction(masterLead({ currentStep: 8 }), at("2026-11-23T15:00:00.000Z"))).toEqual({
      kind: "complete",
    });
  });

  it("text cap binds as an anti-runaway guard", () => {
    const d = planNextAction(
      masterLead({
        currentStep: 2,
        stepSentAt: {
          text1: "2026-11-12T14:00:00.000Z",
          text2: "2026-11-13T14:00:00.000Z",
          text3: "2026-11-15T14:00:00.000Z",
          text4: "2026-11-19T14:00:00.000Z",
          closeout: "2026-11-22T14:00:00.000Z",
        },
      }),
      at("2026-11-13T15:00:00.000Z")
    );
    expect(d).toMatchObject({ kind: "skip", reason: "caps_reached" });
  });
});

describe("master cadence timing", () => {
  it("Text 1 fires at minute 0, in-window", () => {
    const d = planNextAction(masterLead(), at("2026-11-12T14:00:30.000Z"));
    expect(d.kind).toBe("send_text");
    if (d.kind === "send_text") {
      expect(d.step).toBe("text1");
      expect(d.body).toContain("hi Alex, it's Bethany at Reserve Investment Group");
    }
  });

  it("nothing fires before the submit instant", () => {
    expect(planNextAction(masterLead(), at("2026-11-12T13:59:00.000Z"))).toMatchObject({
      kind: "wait",
      reason: "not_due",
    });
  });

  it("an overnight submit defers Text 1 to 8:00 AM local (Oct 22 rule)", () => {
    const lead = masterLead({ submittedAt: "2026-11-12T07:00:00.000Z" }); // 02:00 ET
    expect(planNextAction(lead, at("2026-11-12T07:05:00.000Z"))).toMatchObject({
      kind: "wait",
      reason: "outside_window",
    });
    expect(planNextAction(lead, at("2026-11-12T13:00:00.000Z")).kind).toBe("send_text"); // 08:00 ET
  });

  it("the window closes at 9:00 PM local", () => {
    const lead = masterLead({ submittedAt: "2026-11-13T02:00:00.000Z" }); // 21:00 ET Nov 12
    expect(planNextAction(lead, at("2026-11-13T02:00:00.000Z"))).toMatchObject({
      kind: "wait",
      reason: "outside_window",
    });
    const justInside = masterLead({ submittedAt: "2026-11-13T01:59:00.000Z" }); // 20:59 ET
    expect(planNextAction(justInside, at("2026-11-13T01:59:30.000Z")).kind).toBe("send_text");
  });

  it("the AI call is due at minute 5 after Text 1 — not before", () => {
    const lead = masterLead({
      currentStep: 1,
      stepSentAt: { text1: "2026-11-12T14:00:00.000Z" },
    });
    expect(planNextAction(lead, at("2026-11-12T14:03:00.000Z"))).toMatchObject({
      kind: "wait",
      reason: "not_due",
    });
    const d = planNextAction(lead, at("2026-11-12T14:05:00.000Z"));
    expect(d).toMatchObject({ kind: "place_call", step: "call1", attempt: 1, voicemailAllowed: false });
  });

  it("Nudge 2 is due day 1, not the same day", () => {
    const lead = masterLead({
      currentStep: 2,
      stepSentAt: { text1: "2026-11-12T14:00:00.000Z", call1: "2026-11-12T14:05:00.000Z" },
    });
    expect(planNextAction(lead, at("2026-11-12T20:00:00.000Z"))).toMatchObject({
      kind: "wait",
      reason: "not_due",
    });
    const d = planNextAction(lead, at("2026-11-13T15:00:00.000Z"));
    expect(d.kind).toBe("send_text");
    if (d.kind === "send_text") {
      expect(d.step).toBe("text2");
      expect(d.body).toBe(
        "hi Alex, Bethany again - no rush. your auto & home worksheet is still here when you're ready. want a quick call this week - morning or afternoon?"
      );
    }
  });

  it("call attempt 2 (day 2) arms the voicemail variant (§2.3)", () => {
    const lead = masterLead({
      currentStep: 3,
      stepSentAt: {
        text1: "2026-11-12T14:00:00.000Z",
        call1: "2026-11-12T14:05:00.000Z",
        text2: "2026-11-13T15:00:00.000Z",
      },
    });
    expect(planNextAction(lead, at("2026-11-14T15:00:00.000Z"))).toMatchObject({
      kind: "place_call",
      step: "call2",
      attempt: 2,
      voicemailAllowed: true,
    });
  });

  it("the day-10 close-out fires on day 10 (Stamp 3)", () => {
    const lead = masterLead({
      currentStep: 7,
      stepSentAt: {
        text1: "2026-11-12T14:00:00.000Z",
        call1: "2026-11-12T14:05:00.000Z",
        text2: "2026-11-13T15:00:00.000Z",
        call2: "2026-11-14T15:00:00.000Z",
        text3: "2026-11-15T15:00:00.000Z",
        call3: "2026-11-17T15:00:00.000Z",
        text4: "2026-11-19T15:00:00.000Z",
      },
    });
    expect(planNextAction(lead, at("2026-11-21T15:00:00.000Z"))).toMatchObject({
      kind: "wait",
      reason: "not_due",
    });
    const d = planNextAction(lead, at("2026-11-22T15:00:00.000Z"));
    expect(d.kind).toBe("send_text");
    if (d.kind === "send_text") {
      expect(d.step).toBe("closeout");
      expect(d.body).toContain("closing the loop on your auto & home worksheet");
    }
  });
});

describe("spacing guards (§1.3)", () => {
  it("never two touches inside the same hour after minute 5", () => {
    const lead = masterLead({
      currentStep: 4, // text3, due day 3
      stepSentAt: {
        text1: "2026-11-12T14:00:00.000Z",
        call1: "2026-11-12T14:05:00.000Z",
        text2: "2026-11-13T14:00:00.000Z",
        call2: "2026-11-15T14:30:00.000Z", // 09:30 ET day 3
      },
    });
    expect(planNextAction(lead, at("2026-11-15T15:00:00.000Z"))).toMatchObject({
      kind: "wait",
      reason: "same_hour_guard",
    });
    expect(planNextAction(lead, at("2026-11-15T15:31:00.000Z")).kind).toBe("send_text");
  });

  it("max one call per day (called-party local)", () => {
    const lead = masterLead({
      currentStep: 5, // call3, due day 5 = Tue 2026-11-17
      stepSentAt: {
        text1: "2026-11-12T14:00:00.000Z",
        call1: "2026-11-12T14:05:00.000Z",
        text2: "2026-11-13T14:00:00.000Z",
        call2: "2026-11-17T13:30:00.000Z", // a call already placed today (08:30 ET)
        text3: "2026-11-15T16:00:00.000Z",
      },
    });
    expect(planNextAction(lead, at("2026-11-17T15:00:00.000Z"))).toMatchObject({
      kind: "wait",
      reason: "call_day_cap",
    });
  });
});

describe("called-party timezone (§1.1)", () => {
  it("a Chicago number shifts the window to Central", () => {
    const lead = masterLead({
      phone: "+13125550101",
      timezone: undefined,
      submittedAt: "2026-11-12T13:30:00.000Z", // 07:30 CT
    });
    expect(planNextAction(lead, at("2026-11-12T13:30:30.000Z"))).toMatchObject({
      kind: "wait",
      reason: "outside_window",
    });
    expect(planNextAction(lead, at("2026-11-12T14:05:00.000Z")).kind).toBe("send_text"); // 08:05 CT
  });

  it("an unknown area code defaults to Eastern", () => {
    const lead = masterLead({
      phone: "+19995550101",
      timezone: undefined,
      submittedAt: "2026-11-12T12:30:00.000Z", // 07:30 ET (unknown zone default)
    });
    expect(planNextAction(lead, at("2026-11-12T12:30:30.000Z"))).toMatchObject({
      kind: "wait",
      reason: "outside_window",
    });
  });
});

describe("annuity cadence (Oct 22 §3 + §1.2 upgrade)", () => {
  it("Tier C never enters; an unknown tier is ineligible", () => {
    expect(planNextAction(annuityLead({ tier: "C" }), at("2026-11-13T14:00:30.000Z"))).toMatchObject({
      kind: "skip",
      reason: "tier_ineligible",
    });
    expect(
      planNextAction(annuityLead({ tier: undefined }), at("2026-11-13T14:00:30.000Z"))
    ).toMatchObject({ kind: "skip", reason: "tier_ineligible" });
  });

  it("Tier A Text 1 at submit carries the concern line", () => {
    const d = planNextAction(annuityLead(), at("2026-11-13T14:00:30.000Z"));
    expect(d.kind).toBe("send_text");
    if (d.kind === "send_text") {
      expect(d.step).toBe("atext1");
      expect(d.body).toContain("you flagged the fees on my current contract as the big question");
    }
  });

  it("Tier A with an empty [concern] is HELD for Bethany (§2.1)", () => {
    const d = planNextAction(annuityLead({ concern: undefined }), at("2026-11-13T14:00:30.000Z"));
    expect(d).toMatchObject({ kind: "hold", reason: "missing_token", missingTokens: ["[concern]"] });
  });

  it("the AI call follows Annuity Text 1 at ~minute 5 (§1.2 upgrade)", () => {
    const lead = annuityLead({
      currentStep: 1,
      stepSentAt: { atext1: "2026-11-13T14:00:00.000Z" },
    });
    expect(planNextAction(lead, at("2026-11-13T14:05:00.000Z"))).toMatchObject({
      kind: "place_call",
      step: "acall1",
      attempt: 1,
      voicemailAllowed: false,
    });
  });

  it("business-day cadence: nudge bd2, call retry bd3, final bd5 (Fri submit)", () => {
    const afterText = {
      stepSentAt: { atext1: "2026-11-13T14:00:00.000Z", acall1: "2026-11-13T14:05:00.000Z" },
    };
    // Mon Nov 16 = business day 1 → nudge not due.
    expect(
      planNextAction(annuityLead({ currentStep: 2, ...afterText }), at("2026-11-16T15:00:00.000Z"))
    ).toMatchObject({ kind: "wait", reason: "not_due" });
    // Tue Nov 17 = business day 2 → nudge fires.
    const nudge = planNextAction(
      annuityLead({ currentStep: 2, ...afterText }),
      at("2026-11-17T15:00:00.000Z")
    );
    expect(nudge.kind).toBe("send_text");
    if (nudge.kind === "send_text") expect(nudge.step).toBe("atext2");

    const afterNudge = {
      stepSentAt: { ...afterText.stepSentAt, atext2: "2026-11-17T15:00:00.000Z" },
    };
    // Wed Nov 18 = business day 3 → call retry, voicemail armed.
    expect(
      planNextAction(annuityLead({ currentStep: 3, ...afterNudge }), at("2026-11-18T15:00:00.000Z"))
    ).toMatchObject({ kind: "place_call", step: "acall2", attempt: 2, voicemailAllowed: true });

    const afterCall = {
      stepSentAt: { ...afterNudge.stepSentAt, acall2: "2026-11-18T15:00:00.000Z" },
    };
    // Thu Nov 19 = business day 4 → final not due; Fri Nov 20 = bd5 → fires.
    expect(
      planNextAction(annuityLead({ currentStep: 4, ...afterCall }), at("2026-11-19T15:00:00.000Z"))
    ).toMatchObject({ kind: "wait", reason: "not_due" });
    const fin = planNextAction(
      annuityLead({ currentStep: 4, ...afterCall }),
      at("2026-11-20T15:00:00.000Z")
    );
    expect(fin.kind).toBe("send_text");
    if (fin.kind === "send_text") expect(fin.step).toBe("atext3");
  });
});
