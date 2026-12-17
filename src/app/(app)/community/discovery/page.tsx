import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { DiscoveryAdminQueue } from "@/components/discovery/admin-queue";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingList } from "@/components/ui/skeleton";
import { getAdminDiscoveryRequests } from "@/lib/data/discovery";
import type { AdminDiscoveryRequest } from "@/lib/discovery/types";
import { getViewer } from "@/lib/data/viewer";

export const metadata: Metadata = { title: "Community discovery requests" };

export default function CommunityDiscoveryPage() {
  return (
    <>
      <Link
        href="/community/about"
        className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        About
      </Link>
      <Suspense fallback={<LoadingList label="Loading discovery requests" />}>
        <AdminDiscoveryRequests />
      </Suspense>
    </>
  );
}

async function AdminDiscoveryRequests() {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;

  const community = viewer.current;
  if (community.role !== "admin") {
    return (
      <EmptyState icon={ShieldCheck} title="Only community admins can review these requests">
        <p>Requests are visible only to admins of the destination community.</p>
      </EmptyState>
    );
  }

  let requests: AdminDiscoveryRequest[];
  try {
    requests = await getAdminDiscoveryRequests(community.id);
  } catch {
    return (
      <p role="alert" className="rounded-2xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-800">
        Discovery requests could not be loaded. Please try again.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Discovery requests"
        description={`Review requests for permission to search in ${community.name}. Approval does not share member identities or open the community feed.`}
        className="mb-0"
      />
      <DiscoveryAdminQueue requests={requests} />
    </div>
  );
}
