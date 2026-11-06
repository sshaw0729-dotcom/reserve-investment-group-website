import type { Metadata } from "next";
import { OrganizerProductPage } from "../../../components/rig-funnel/StorePages";

export const metadata: Metadata = {
  title: "\"If Something Happens to Me\" — The Family Emergency Organizer",
  description:
    "A 119-page fill-in organizer that puts your policies, accounts, people, and wishes in one place. Print $39.95, fillable PDF $24, bundle $49 — sold directly by Reserve Investment Group.",
  alternates: { canonical: "/store/if-something-happens-to-me" },
};

export default function Page() {
  return <OrganizerProductPage />;
}
