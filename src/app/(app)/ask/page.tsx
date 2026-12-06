import type { Metadata } from "next";
import { MessageCirclePlus } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ComingNext, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Ask" };

export default function AskPage() {
  return (
    <>
      <PageHeader title="Ask your community" description="Describe what you need. Neighbours who know will reply." />
      <EmptyState icon={MessageCirclePlus} title="Ask once, and the answer stays findable">
        <p>
          Before you post, GRPLY will show answers your neighbours already gave and people who offer
          what you need, so you might not have to wait at all.
        </p>
        <ComingNext>Asking opens in Phase 2</ComingNext>
      </EmptyState>
    </>
  );
}
