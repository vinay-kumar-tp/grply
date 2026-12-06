import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { RequestForm } from "@/components/knowledge/request-form";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/data/viewer";

export const metadata: Metadata = { title: "Ask your community" };

export default function AskPage() {
  return (
    <>
      <PageHeader
        title="Ask your community"
        description="Neighbours who know will reply. Your question stays findable for the next person who needs the same thing."
      />
      <Suspense fallback={<AskSkeleton />}>
        <Ask />
      </Suspense>
    </>
  );
}

async function Ask() {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;
  if (!viewer.profile.onboarded) redirect("/onboarding");

  return (
    <RequestForm
      mode="create"
      isGuest={viewer.isGuest}
      currentCommunityId={viewer.current.id}
      communities={viewer.communities.map((c) => ({ id: c.id, name: c.name, isSample: c.isSample }))}
    />
  );
}

function AskSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-[72px] w-full rounded-2xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-28 rounded-full" />
        ))}
      </div>
    </div>
  );
}
