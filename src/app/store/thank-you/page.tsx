import type { Metadata } from "next";
import { StoreThankYouPage } from "../../../components/rig-funnel/StorePages";

export const metadata: Metadata = {
  title: "Thank You — Your RIG Store Order",
  description:
    "Order confirmed. What happens next with your Reserve Investment Group store purchase — digital delivery by email and print-on-demand timing.",
  alternates: { canonical: "/store/thank-you" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <StoreThankYouPage />;
}
