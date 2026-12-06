import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountPanel } from "./account-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { ComingNext, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Me" };

export default function MePage() {
  return (
    <>
      <PageHeader title="Me" description="Your profile, privacy and settings." />
      <Suspense fallback={<AccountSkeleton />}>
        <AccountPanel />
      </Suspense>
      <ComingNext>Profile, offerings and privacy controls arrive in Phase 1</ComingNext>
    </>
  );
}

function AccountSkeleton() {
  return (
    <div role="status" className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5">
      <span className="sr-only">Loading your account…</span>
      <Skeleton className="size-14 rounded-full" />
      <div className="flex-1">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-2 h-4 w-56" />
      </div>
    </div>
  );
}
