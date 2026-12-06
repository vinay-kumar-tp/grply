import type { Metadata } from "next";
import { MessagesSquare } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ComingNext, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <>
      <PageHeader title="Home" description="What your community is asking for, and what helped." />
      <EmptyState icon={MessagesSquare} title="Your community's requests will appear here">
        <p>
          Once you join your society on GRPLY, you&apos;ll see what neighbours need, from tutors to
          plumbers, and the answers that actually helped.
        </p>
        <ComingNext>Requests and answers arrive in Phase 2</ComingNext>
      </EmptyState>
    </>
  );
}
