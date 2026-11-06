import type { Metadata } from "next";
import { StoreIndexPage } from "../../components/rig-funnel/StorePages";

export const metadata: Metadata = {
  title: "The RIG Store: Plain-English Workbooks & Organizers",
  description:
    "Books and workbooks sold directly by Reserve Investment Group — the Family Emergency Organizer, the Turning 65 Medicare Decision Workbook, and the Merchant Money Kit. Education only, delivered by us, from this site.",
  alternates: { canonical: "/store" },
};

export default function Page() {
  return <StoreIndexPage />;
}
