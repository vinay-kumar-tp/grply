import type { Metadata } from "next";
import { Search } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ComingNext, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Find" };

export default function FindPage() {
  return (
    <>
      <PageHeader title="Find" description="People, skills, services and past answers, in one search." />
      <EmptyState icon={Search} title="One search for everything your community knows">
        <p>
          Search &ldquo;maths tutor&rdquo; and see neighbours who teach, answers that helped others,
          and open requests, all together.
        </p>
        <ComingNext>Search and people discovery arrive in Phase 3</ComingNext>
      </EmptyState>
    </>
  );
}
