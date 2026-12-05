"use client";

import { useRef } from "react";
import "../../styles/funnel.css";
import { useFunnelTheme } from "./useFunnelTheme";
import {
  STORE_INDEX_BODY_HTML,
  ORGANIZER_BODY_HTML,
  TURNING65_WORKBOOK_BODY_HTML,
  MERCHANT_KIT_BODY_HTML,
  STORE_THANK_YOU_BODY_HTML,
  STORE_NEXT_STEP_BODY_HTML,
} from "./content/store.body";

/**
 * RIG Store pages — copy and design stamped by Ron, Dec 5, 2026.
 * Not deployed: checkout slots are placeholders until the Stripe
 * Payment Links land (see CHECKOUT in content/store.body.ts).
 *
 * Direct sales only: every funnel surface points at these routes on
 * reserveinvestmentgroup.com. Buy buttons are Stripe Payment Links whose
 * URLs live in ONE place — the CHECKOUT constants in
 * content/store.body.ts — and are placeholders until activation (see the
 * build report: ~/workspace/your_files/rig-products/
 * rig-store-build-report-2026-11-06.md). All pages are static education /
 * product copy — no forms, no client-side checkout state.
 */
function StoreShell({ html }: { html: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useFunnelTheme(rootRef);

  return (
    <div
      ref={rootRef}
      className="rig-funnel-page store-page"
      data-theme="light"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** /store — index: launch products + coming-soon slate. */
export function StoreIndexPage() {
  return <StoreShell html={STORE_INDEX_BODY_HTML} />;
}

/** /store/if-something-happens-to-me — Organizer, 3 buy options. */
export function OrganizerProductPage() {
  return <StoreShell html={ORGANIZER_BODY_HTML} />;
}

/** /store/turning-65-workbook — Medicare Decision Workbook (digital). */
export function Turning65WorkbookPage() {
  return <StoreShell html={TURNING65_WORKBOOK_BODY_HTML} />;
}

/** /store/merchant-money-kit — Merchant Money Kit (digital). */
export function MerchantMoneyKitPage() {
  return <StoreShell html={MERCHANT_KIT_BODY_HTML} />;
}

/** /store/thank-you — post-purchase confirmation + delivery expectations. */
export function StoreThankYouPage() {
  return <StoreShell html={STORE_THANK_YOU_BODY_HTML} />;
}

/** /store/next-step — post-purchase free review booking (Bookings). */
export function StoreNextStepPage() {
  return <StoreShell html={STORE_NEXT_STEP_BODY_HTML} />;
}
