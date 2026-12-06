import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ComingNext, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Community" };

export default function CommunityPage() {
  return (
    <>
      <PageHeader title="Community" description="Your society, its members and what it needs most." />
      <EmptyState icon={Building2} title="You haven't joined a community yet">
        <p>
          Open the invite link your society shared on WhatsApp, or ask your community admin for the
          invite code.
        </p>
        <ComingNext>Joining arrives in Phase 1 · Demand Pulse in Phase 4</ComingNext>
      </EmptyState>
    </>
  );
}
