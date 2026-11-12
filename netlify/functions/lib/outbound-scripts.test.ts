import { describe, expect, it } from "vitest";
import {
  renderScript,
  renderVoicemail,
  SMS_SCRIPTS,
} from "./outbound-scripts";

// The strings below are the stamped scripts (Oct 22 file, carried into
// spec §2.1; all six stamped 2026-11-12). They are asserted
// character-for-character so a silent wording drift fails the suite.

describe("renderScript — master sequence", () => {
  const values = { firstName: "Alex", line: "auto & home" };

  it("renders Text 1 exactly", () => {
    const { body, missingTokens } = renderScript("text1", values);
    expect(missingTokens).toEqual([]);
    expect(body).toBe(
      "hi Alex, it's Bethany at Reserve Investment Group - you just sent in our auto & home worksheet. want me to grab you a time for a free intro call to walk through it? Reply STOP to end"
    );
  });

  it("renders Nudge 2, Nudge 3 and the Final nudge exactly", () => {
    expect(renderScript("nudge2", values).body).toBe(
      "hi Alex, Bethany again - no rush. your auto & home worksheet is still here when you're ready. want a quick call this week - morning or afternoon?"
    );
    expect(renderScript("nudge3", values).body).toBe(
      "hi Alex, Bethany at RIG - most folks who run the auto & home worksheet have one question they want answered. want to talk yours through? about 15 min"
    );
    expect(renderScript("final", values).body).toBe(
      "hi Alex, last note from me - I'll close out your auto & home worksheet for now, but it's saved if you want it later. just reply here anytime and I'll pull it back up. - Bethany, Reserve Investment Group"
    );
  });

  it("renders the stamped day-10 close-out exactly", () => {
    expect(renderScript("closeout", values).body).toBe(
      "hi Alex, Bethany at Reserve Investment Group - closing the loop on your auto & home worksheet. no more notes from me after this. the door stays open: reply anytime and I'll pick it right back up. Reply STOP to end"
    );
  });

  it("reports a missing [line] instead of firing half-personalized", () => {
    const { missingTokens } = renderScript("text1", { firstName: "Alex" });
    expect(missingTokens).toEqual(["[line]"]);
  });

  it("reports a missing [first name]", () => {
    const { missingTokens } = renderScript("nudge2", { line: "life" });
    expect(missingTokens).toEqual(["[first name]"]);
  });
});

describe("renderScript — Annuity Checkup variant", () => {
  const base = {
    firstName: "Grace",
    line: "annuity checkup",
    bestTime: "weekday mornings",
    concern: "the fees on my current contract",
  };

  it("Tier A Text 1 carries the stamped [concern] callback line", () => {
    const { body, missingTokens } = renderScript("annuity_text1", { ...base, tier: "A" });
    expect(missingTokens).toEqual([]);
    expect(body).toBe(
      "hi Grace, it's Bethany with Reserve Investment Group - you asked for the Annuity Owner's Checkup and finished the application, thank you. I just need 2 min to confirm a couple things and get you on the calendar. is now okay, or is weekday mornings better? you flagged the fees on my current contract as the big question, so we'll start there. Reply STOP to end"
    );
  });

  it("Tier B Text 1 has no concern sentence and needs no [concern]", () => {
    const { body, missingTokens } = renderScript("annuity_text1", {
      firstName: "Grace",
      line: "annuity checkup",
      bestTime: "weekday mornings",
      tier: "B",
    });
    expect(missingTokens).toEqual([]);
    expect(body).not.toContain("you flagged");
    expect(body.endsWith("better? Reply STOP to end")).toBe(true);
  });

  it("Tier A without a [concern] value reports the token missing", () => {
    const { missingTokens } = renderScript("annuity_text1", {
      firstName: "Grace",
      line: "annuity checkup",
      bestTime: "weekday mornings",
      tier: "A",
    });
    expect(missingTokens).toEqual(["[concern]"]);
  });

  it("Annuity texts report a missing [best time]", () => {
    expect(
      renderScript("annuity_text1", { firstName: "Grace", line: "annuity checkup", tier: "B" }).missingTokens
    ).toEqual(["[best time]"]);
    expect(
      renderScript("annuity_nudge2", { firstName: "Grace", line: "annuity checkup" }).missingTokens
    ).toEqual(["[best time]"]);
  });

  it("renders the day-2 nudge and day-5 final exactly", () => {
    expect(renderScript("annuity_nudge2", base).body).toBe(
      "hi Grace, Bethany again - your checkup is already prepped on our end, we just need the quick confirmation call to lock your time. does weekday mornings still work, or want me to send a couple options?"
    );
    expect(renderScript("annuity_final", base).body).toBe(
      "hi Grace, last note from me - I'll keep your checkup file open a little longer, but I don't want to keep nudging you. if you want the free review, just reply here and I'll grab you a time. sometimes the answer is keep what you have, and that's fine too. - Bethany"
    );
  });
});

describe("renderVoicemail — spec §2.3", () => {
  const values = { firstName: "Alex", line: "auto & home" };

  it("attempt 2/3 base variant names the published callback number", () => {
    const { body, missingTokens } = renderVoicemail(values, false);
    expect(missingTokens).toEqual([]);
    expect(body).toBe(
      "Hi Alex, this is an automated message from Reserve Investment Group, following up on the auto & home worksheet you sent in. No rush at all — call us back at (216) 284-3615 whenever it suits you, or just reply to our text. Thanks."
    );
  });

  it("final attempt appends the last-try line", () => {
    const { body } = renderVoicemail(values, true);
    expect(body.endsWith("This is our last try — your worksheet stays saved if you want it later.")).toBe(true);
  });
});

describe("script table integrity", () => {
  it("every script id has a non-empty template", () => {
    for (const [id, template] of Object.entries(SMS_SCRIPTS)) {
      expect(template.length, id).toBeGreaterThan(20);
    }
  });
});
