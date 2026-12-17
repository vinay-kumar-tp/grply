import type { Metadata } from "next";
import { ArrowLeft, Building2, FlaskConical } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BusinessPortal } from "@/components/promotions/business-portal";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingList } from "@/components/ui/skeleton";
import {
  getBusinessAnalytics,
  getBusinessCampaigns,
  getOwnedBusinesses,
  getPromotionTaxonomy,
  getSamplePromotionCommunities,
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
        description="Create a business profile, prepare promotions for sample communities, and view prototype performance."
      />
      <Suspense fallback={<LoadingList label="Loading business portal" />}>
        <BusinessContent />
      </Suspense>
    </>
  );
}

async function BusinessContent() {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <EmptyState
        icon={Building2}
        title="Sign in to open your business workspace"
        action={
          <ButtonLink href="/sign-in?next=/business" size="lg">
            Sign in with GRPLY
          </ButtonLink>
        }
      >
        <p>Use your existing GRPLY account. This prototype only uses sample businesses and sample communities.</p>
      </EmptyState>
    );
  }

  const [businesses, taxonomy, communities] = await Promise.all([
    getOwnedBusinesses(viewer),
    getPromotionTaxonomy(),
    getSamplePromotionCommunities(),
  ]);

  const [campaignLists, analyticsLists] = await Promise.all([
    Promise.all(businesses.map((b) => getBusinessCampaigns(b.id))),
    Promise.all(businesses.map((b) => getBusinessAnalytics(b.id))),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <Notice tone="info" icon={FlaskConical}>
        <span className="font-semibold">Sample-only prototype.</span> Promotions here use fictional sample data and
        can only be submitted to clearly labelled sample communities. They are never shown to real community members.
      </Notice>
      <BusinessPortal
        isGuest={viewer.isGuest}
        businesses={businesses}
        campaigns={campaignLists.flat()}
        analytics={analyticsLists.flat()}
        categories={taxonomy.categories}
        segments={taxonomy.segments}
        communities={communities}
      />
    </div>
  );
}
