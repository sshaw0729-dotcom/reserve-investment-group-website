import type { Metadata } from "next";
import { Turning65WorkbookPage } from "../../../components/rig-funnel/StorePages";

export const metadata: Metadata = {
  title: "Turning 65: The Medicare Decision Workbook",
  description:
    "A fill-in guide to how Medicare works — the four parts, enrollment windows, penalty traps, and costs, with worksheets to decide on paper first. Education only; no plan recommendations. $16.99 digital workbook.",
  alternates: { canonical: "/store/turning-65-workbook" },
};

export default function Page() {
  return <Turning65WorkbookPage />;
}
