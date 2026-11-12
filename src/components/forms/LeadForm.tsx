"use client";
import { useRef, useState } from "react";
import { track } from "../../lib/analytics/track";
import { turnstileEnabled } from "../../lib/turnstile-client";
import { TurnstileWidget } from "./TurnstileWidget";

type LeadFormProps = {
  formId: string;
  pageSlug: string;
  areaOfInterestDefault?: string;
  downloadHref?: string;
  downloadLabel?: string;
  variant?: "full" | "compact";
  submitLabel?: string;
};

type FieldErrors = Partial<Record<"firstName" | "lastName" | "email" | "consent" | "verification", string>>;

export function LeadForm({ formId, pageSlug, areaOfInterestDefault, downloadHref, downloadLabel, variant = "full", submitLabel }: LeadFormProps) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errors, setErrors] = useState<FieldErrors>({});
  const startedRef = useRef(false);
  const turnstileTokenRef = useRef<string | null>(null);
  const [widgetResetKey, setWidgetResetKey] = useState(0);
  const compact = variant === "compact";

  function handleFocus() {
    if (!startedRef.current) {
      startedRef.current = true;
      track("form_started", { form_id: formId, page_slug: pageSlug });
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const consent = formData.get("consent") === "on";

    const nextErrors: FieldErrors = {};
    if (!firstName) nextErrors.firstName = "First name is required.";
    if (!lastName) nextErrors.lastName = "Last name is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = "Enter a valid email address.";
    if (!consent) nextErrors.consent = "Please confirm you'd like us to contact you.";

    // Spam gate (2026-10-31): when Turnstile is configured, a visitor
    // must hold a fresh widget token before the submission leaves the
    // browser; the server verifies it again before accepting the lead.
    if (turnstileEnabled() && !turnstileTokenRef.current) {
      nextErrors.verification = "Please complete the verification check below.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      track("form_validation_error", { form_id: formId, page_slug: pageSlug });
      return;
    }

    setErrors({});
    setStatus("submitting");

    try {
      const res = await fetch("/.netlify/functions/submit-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          phone: formData.get("phone") ?? "",
          areaOfInterest: formData.get("areaOfInterest") ?? "",
          preferredContactMethod: formData.get("preferredContactMethod") ?? "email",
          consent,
          formId,
          pageSlug,
          website: formData.get("website") ?? "",
          turnstileToken: turnstileTokenRef.current ?? "",
        }),
      });
      if (!res.ok) throw new Error("submission failed");
      setStatus("success");
      track("form_submitted", { form_id: formId, page_slug: pageSlug });
    } catch {
      setStatus("error");
      // Turnstile tokens are single-use: force a fresh challenge so a
      // retry doesn't resubmit the spent token and fail verification.
      turnstileTokenRef.current = null;
      setWidgetResetKey((key) => key + 1);
    }
  }

  if (status === "success") {
    return (
      <div role="status" className="form-success">
        <p>Thank you — we&apos;ve received your request and will be in touch.</p>
        {downloadHref && (
          <p>
            <a
              href={downloadHref}
              className="btn btn-primary"
              onClick={() => track("resource_downloaded", { resource_id: formId, page_slug: pageSlug })}
            >
              {downloadLabel ?? "Download now"}
            </a>
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} onFocus={handleFocus} noValidate className={compact ? "lead-form lead-form-compact" : "lead-form"}>
      <p className="lead-form-privacy-notice">
        Do not submit confidential account information, Social Security
        numbers, passwords, tax documents, investment statements, or other
        sensitive information through this form.
      </p>

      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor={`${formId}-website`}>Website</label>
        <input id={`${formId}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="form-field">
        <label htmlFor={`${formId}-firstName`}>First name</label>
        <input id={`${formId}-firstName`} name="firstName" type="text" autoComplete="given-name" aria-invalid={Boolean(errors.firstName)} aria-describedby={errors.firstName ? `${formId}-firstName-error` : undefined} />
        {errors.firstName && <span id={`${formId}-firstName-error`} className="form-error">{errors.firstName}</span>}
      </div>

      <div className="form-field">
        <label htmlFor={`${formId}-lastName`}>Last name</label>
        <input id={`${formId}-lastName`} name="lastName" type="text" autoComplete="family-name" aria-invalid={Boolean(errors.lastName)} aria-describedby={errors.lastName ? `${formId}-lastName-error` : undefined} />
        {errors.lastName && <span id={`${formId}-lastName-error`} className="form-error">{errors.lastName}</span>}
      </div>

      <div className="form-field">
        <label htmlFor={`${formId}-email`}>Email</label>
        <input id={`${formId}-email`} name="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? `${formId}-email-error` : undefined} />
        {errors.email && <span id={`${formId}-email-error`} className="form-error">{errors.email}</span>}
      </div>

      {compact ? (
        <>
          <input type="hidden" name="areaOfInterest" value={areaOfInterestDefault ?? ""} />
          <input type="hidden" name="preferredContactMethod" value="email" />
        </>
      ) : (
        <>
          <div className="form-field">
            <label htmlFor={`${formId}-phone`}>Phone (optional)</label>
            <input id={`${formId}-phone`} name="phone" type="tel" autoComplete="tel" />
            <p className="form-microcopy">We reply fast — usually within minutes, between 8 AM and 9 PM ET.</p>
          </div>

          <div className="form-field">
            <label htmlFor={`${formId}-areaOfInterest`}>General area of interest</label>
            <select id={`${formId}-areaOfInterest`} name="areaOfInterest" defaultValue={areaOfInterestDefault ?? ""}>
              <option value="">Select one</option>
              <option value="medicare">Medicare</option>
              <option value="life-insurance">Life Insurance</option>
              <option value="auto-home-insurance">Auto &amp; Home Insurance</option>
              <option value="merchant-services">Merchant Services</option>
              <option value="financial-planning">Financial Planning</option>
              <option value="retirement-planning">Retirement Planning</option>
              <option value="business-owner-planning">Business Owner Planning</option>
              <option value="wealth-management">Wealth Management</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor={`${formId}-preferredContactMethod`}>Preferred contact method</label>
            <select id={`${formId}-preferredContactMethod`} name="preferredContactMethod" defaultValue="email">
              <option value="email">Email</option>
              <option value="phone">Phone</option>
            </select>
          </div>
        </>
      )}

      <div className="form-field form-field-checkbox">
        <input id={`${formId}-consent`} name="consent" type="checkbox" aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? `${formId}-consent-error` : undefined} />
        <label htmlFor={`${formId}-consent`}>
          Yes — call and text me about my request. I agree Reserve Investment Group may contact me at the phone number I provided — including calls using an AI-generated voice and text messages — about my inquiry and related services. Message and data rates may apply. Text STOP to end texts; tell us anytime to stop calls. My consent is not a condition of buying anything. See our <a href="/privacy/">Privacy Policy</a>.
        </label>
        {errors.consent && <span id={`${formId}-consent-error`} className="form-error">{errors.consent}</span>}
      </div>

      <div className="form-field">
        <TurnstileWidget
          resetKey={widgetResetKey}
          onTokenChange={(token) => {
            turnstileTokenRef.current = token;
            if (token) setErrors((prev) => ({ ...prev, verification: undefined }));
          }}
        />
        {errors.verification && <span className="form-error" role="alert">{errors.verification}</span>}
      </div>

      <button type="submit" className="btn btn-primary" disabled={status === "submitting"}>
        {status === "submitting" ? "Submitting…" : (submitLabel ?? "Submit")}
      </button>

      {status === "error" && <p role="alert" className="form-error">Something went wrong. Please try again, or contact us directly.</p>}
    </form>
  );
}
