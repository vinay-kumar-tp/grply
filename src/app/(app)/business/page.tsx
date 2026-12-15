import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { SignedOut } from "@/components/community/no-community";
import { BusinessPortal } from "@/components/promotions/business-portal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingList } from "@/components/ui/skeleton";
import {
  getBusinessAnalytics,
  getBusinessCampaigns,
  getOwnedBusinesses,
  getPromotionTaxonomy,
} from "@/lib/data/promotions";
import { getViewer } from "@/lib/data/viewer";

export const metadata: Metadata = { title: "Business promotions" };

export default function BusinessPage() {
  return (
    <>
      <Link
        href="/me"
        className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Me
      </Link>
      <PageHeader
        title="Business promotions"
        description="Create a business profile, submit relevant promotions for community admin approval, and view aggregate performance."
      />
      <Suspense fallback={<LoadingList label="Loading business portal" />}>
        <BusinessContent />
      </Suspense>
    </>
  );
}

async function BusinessContent() {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;

  const [businesses, taxonomy] = await Promise.all([
    getOwnedBusinesses(viewer),
    getPromotionTaxonomy(),
  ]);

  const [campaignLists, analyticsLists] = await Promise.all([
    Promise.all(businesses.map((b) => getBusinessCampaigns(b.id))),
    Promise.all(businesses.map((b) => getBusinessAnalytics(b.id))),
  ]);

  return (
    <BusinessPortal
      isGuest={viewer.isGuest}
      businesses={businesses}
      campaigns={campaignLists.flat()}
      analytics={analyticsLists.flat()}
      categories={taxonomy.categories}
      segments={taxonomy.segments}
      communities={viewer.communities
        .filter((c) => !c.isSample)
        .map((c) => ({ id: c.id, name: c.name, locality: c.locality }))}
    />
  );
}
