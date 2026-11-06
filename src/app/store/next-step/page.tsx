import type { Metadata } from "next";
import { StoreNextStepPage } from "../../../components/rig-funnel/StorePages";

export const metadata: Metadata = {
  title: "Your Free Next Step — Protection, Medicare & Cost Reviews",
  description:
    "Every RIG store product ends with a free, no-obligation review: Protection Review, Medicare Review, or Processing Cost Review. Bring the book; we'll work through the open items.",
  alternates: { canonical: "/store/next-step" },
};

export default function Page() {
  return <StoreNextStepPage />;
}
