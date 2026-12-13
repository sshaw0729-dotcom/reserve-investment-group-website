import type { Metadata } from "next";
import { MerchantMoneyKitPage } from "../../../components/rig-funnel/StorePages";

export const metadata: Metadata = {
  title: "The Merchant Money Kit — Swipe-Fee Tracker & Money Log",
  description:
    "A workbook that teaches business owners to read their own card-processing statements and compute their effective rate. Education, not advice; math, not promises. $24.99 digital kit.",
  alternates: { canonical: "/store/merchant-money-kit" },
};

export default function Page() {
  return <MerchantMoneyKitPage />;
}
