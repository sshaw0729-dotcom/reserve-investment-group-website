import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// §6.4 consent copy (outbound follow-up workflow spec, stamped
// 2026-11-12): the shared LeadForm must carry the stamped wording
// verbatim. This reads the component source because the guarantee that
// matters is the exact text a visitor sees next to the checkbox.

const source = readFileSync(new URL("./LeadForm.tsx", import.meta.url), "utf8");

const STAMPED_CHECKBOX_TEXT =
  "Yes — call and text me about my request. I agree Reserve Investment Group may contact me at the phone number I provided — including calls using an AI-generated voice and text messages — about my inquiry and related services. Message and data rates may apply. Text STOP to end texts; tell us anytime to stop calls. My consent is not a condition of buying anything.";

const STAMPED_PHONE_MICROCOPY = "We reply fast — usually within minutes, between 8 AM and 9 PM ET.";

describe("LeadForm §6.4 consent copy", () => {
  it("carries the stamped checkbox wording verbatim", () => {
    expect(source).toContain(STAMPED_CHECKBOX_TEXT);
  });

  it("carries the stamped microcopy under the phone field", () => {
    expect(source).toContain(STAMPED_PHONE_MICROCOPY);
  });

  it("no longer carries the old generic consent wording", () => {
    expect(source).not.toContain("be contacted about the services described on this page");
  });

  it("keeps the consent checkbox unchecked by default", () => {
    const checkboxLine = source.split("\n").find((line) => line.includes('name="consent"'));
    expect(checkboxLine).toBeDefined();
    expect(checkboxLine).not.toContain("checked");
    expect(source).not.toContain("defaultChecked");
  });
});
