import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { AdminPromotionsPanel } from "@/components/promotions/admin-promotions-panel";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingList } from "@/components/ui/skeleton";
import {
  getCommunityPromotionConfig,
  getCommunityPromotionReviews,
  getPromotionTaxonomy,
} from "@/lib/data/promotions";
import { getViewer } from "@/lib/data/viewer";

export const metadata: Metadata = { title: "Business promotions review" };

export default function CommunityPromotionsPage() {
  return (
    <>
      <Link
        href="/community/about"
        className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        About
      </Link>
      <Suspense fallback={<LoadingList label="Loading business promotions" />}>
        <AdminPromotions />
      </Suspense>
    </>
  );
}

async function AdminPromotions() {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;

  const community = viewer.current;
  if (community.role !== "admin") {
    return (
      <EmptyState icon={ShieldCheck} title="Only community admins can review promotions">
        <p>Community admins review every business promotion before it can appear in {community.name}.</p>
      </EmptyState>
    );
  }
  if (!community.isSample) {
    return (
      <EmptyState icon={ShieldCheck} title="Promotions are available in the sample prototype only">
        <p>Real communities cannot review or receive prototype promotions.</p>
      </EmptyState>
    );
  }

  const [reviews, taxonomy, config] = await Promise.all([
    getCommunityPromotionReviews(community.id),
    getPromotionTaxonomy(),
    getCommunityPromotionConfig(community.id),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Business promotions"
        description={`Review promotions submitted to ${community.name}. Approving here applies only to ${community.name}.`}
        className="mb-0"
      />
      <AdminPromotionsPanel
        communityName={community.name}
        reviews={reviews}
        segments={taxonomy.segments}
        defaultSegments={config.defaultAudienceSegments}
        policy={config.policy}
      />
    </div>
  );
}
