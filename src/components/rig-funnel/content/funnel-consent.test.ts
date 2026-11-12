import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// §6.4 consent copy (outbound follow-up workflow spec, stamped
// 2026-11-12), phase 2b: the rig-funnel body forms render raw HTML from
// these *.body.ts sources instead of the shared LeadForm, so their
// consent checkbox labels must carry the same stamped wording verbatim.
// These read the sources because the guarantee that matters is the exact
// text a visitor sees next to each checkbox.

const STAMPED_CHECKBOX_TEXT =
  "Yes — call and text me about my request. I agree Reserve Investment Group may contact me at the phone number I provided — including calls using an AI-generated voice and text messages — about my inquiry and related services. Message and data rates may apply. Text STOP to end texts; tell us anytime to stop calls. My consent is not a condition of buying anything.";

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), "utf8");

const countOccurrences = (haystack: string, needle: string) => haystack.split(needle).length - 1;

// Every funnel-specific contact-consent checkbox on the site, by file.
// Counts are the phase-2 inventory: quote 8, annuity 2, life 3, pc 1,
// merchant 1.
const IN_SCOPE: Record<string, number> = {
  "quote.body.ts": 8,
  "annuity.body.ts": 2,
  "life.body.ts": 3,
  "pc.body.ts": 1,
  "merchant.body.ts": 1,
};

// The pre-§6.4 funnel consent wordings. None of these may survive in an
// in-scope file.
const OLD_WORDINGS = [
  "I agree to be contacted by phone, text, or email about this quote request.",
  "Text me at this mobile number and contact me by phone or email",
  "I agree to be contacted about this request. Consent is not a condition of purchase.",
  "I agree to be contacted about this conversation.",
  "I agree to be contacted by phone, text, or email about this request.",
  "I agree to be contacted about this review.",
];

describe("rig-funnel body forms §6.4 consent copy", () => {
  for (const [file, expectedCount] of Object.entries(IN_SCOPE)) {
    describe(file, () => {
      const source = read(file);

      it(`carries the stamped wording verbatim on all ${expectedCount} consent checkboxes`, () => {
        expect(countOccurrences(source, STAMPED_CHECKBOX_TEXT)).toBe(expectedCount);
        expect(countOccurrences(source, 'name="consent"')).toBe(expectedCount);
      });

      it("no longer carries any old funnel consent wording", () => {
        for (const old of OLD_WORDINGS) {
          expect(source).not.toContain(old);
        }
      });

      it("keeps every consent checkbox required and unchecked by default", () => {
        const consentLines = source.split("\n").filter((line) => line.includes('name="consent"'));
        expect(consentLines).toHaveLength(expectedCount);
        for (const line of consentLines) {
          expect(line).toContain('required=""');
          expect(line).not.toContain("checked");
        }
      });
    });
  }

  it("preserves the final-expense government-affiliation disclaimer in life.body.ts", () => {
    // Not consent wording — a program disclaimer inside the fe-form
    // consent label that phase 2b deliberately kept.
    expect(read("life.body.ts")).toContain("This is not a government-affiliated program.");
  });

  it("leaves medicare.body.ts on its Medicare-education wording (§6.5 hard exclusion)", () => {
    const medicare = read("medicare.body.ts");
    expect(medicare).toContain(
      "I agree to be contacted about Medicare education and my one-pager request.",
    );
    expect(medicare).not.toContain(STAMPED_CHECKBOX_TEXT);
    expect(medicare).not.toContain("AI-generated voice");
  });
});
