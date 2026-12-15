"use client";

import { ExternalLink, EyeOff, HelpCircle, MapPin, Megaphone, Sparkles, Tag, ThumbsDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { dismissPromotion } from "@/app/actions/promotions";
import { SampleBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import type { DestinationType } from "@/lib/promotions/validation";

export type SponsoredCardProps = {
  campaignId?: string;
  communityId?: string;
  businessName: string;
  businessLogoUrl?: string | null;
  headline: string;
  description: string;
  creativeUrl?: string | null;
  promotedItem: string;
  categoryLabel: string;
  offerText?: string | null;
  serviceArea?: string | null;
  destinationType: DestinationType;
  destinationUrl: string;
  matchReason?: string;
  isSample?: boolean;
  /** Preview mode disables interactive dismiss/click tracking. */
  preview?: boolean;
};

const ctaLabels: Record<DestinationType, string> = {
  website: "Visit website",
  product_page: "View product / service",
  enquiry: "Send enquiry",
};

export function SponsoredCard({
  campaignId,
  communityId,
  businessName,
  businessLogoUrl,
  headline,
  description,
  creativeUrl,
  promotedItem,
  categoryLabel,
  offerText,
  serviceArea,
  destinationType,
  destinationUrl,
  matchReason,
  isSample = false,
  preview = false,
}: SponsoredCardProps) {
  const [showWhy, setShowWhy] = useState(false);

  const ctaHref =
    !preview && campaignId && communityId
      ? `/promo/${campaignId}/go?c=${encodeURIComponent(communityId)}`
      : destinationUrl || "#";

  return (
    <aside
      aria-label={`Sponsored promotion from ${businessName}`}
      className="rounded-3xl border border-line-strong bg-surface p-5 shadow-soft"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={businessName} src={businessLogoUrl} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">{businessName}</p>
            <p className="truncate text-xs text-ink-subtle">{categoryLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {isSample && <SampleBadge />}
          <span className="inline-flex h-6 items-center gap-1 rounded-full border border-line-strong bg-sunken px-2.5 text-xs font-semibold text-ink-muted">
            <Megaphone aria-hidden className="size-3" />
            Sponsored
          </span>
        </div>
      </div>

      {creativeUrl && (
        <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-paper">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={creativeUrl}
            alt={headline}
            className="h-44 w-full object-cover"
          />
        </div>
      )}

      <div className="mt-3">
        <h3 className="text-[17px] font-bold leading-snug text-ink">{headline}</h3>
        <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink-muted">{description}</p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1 font-medium text-ink">
          <Tag aria-hidden className="size-3.5 text-primary-600" />
          {promotedItem}
        </span>
        {serviceArea && (
          <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1">
            <MapPin aria-hidden className="size-3.5 text-ink-subtle" />
            {serviceArea}
          </span>
        )}
        {offerText && (
          <span className="inline-flex items-center gap-1 rounded-full bg-marigold-100 px-2.5 py-1 font-semibold text-marigold-800">
            <Sparkles aria-hidden className="size-3.5" />
            {offerText}
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {preview ? (
          <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary-600 px-4 text-sm font-semibold text-white">
            {ctaLabels[destinationType]}
            <ExternalLink aria-hidden className="size-4" />
          </span>
        ) : (
          <a
            href={ctaHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
          >
            {ctaLabels[destinationType]}
            <ExternalLink aria-hidden className="size-4" />
          </a>
        )}

        <button
          type="button"
          onClick={() => setShowWhy((v) => !v)}
          aria-expanded={showWhy}
          className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <HelpCircle aria-hidden className="size-3.5" />
          Why am I seeing this?
        </button>

        {!preview && campaignId && (
          <div className="ml-auto flex items-center gap-1">
            <form action={dismissPromotion}>
              <input type="hidden" name="campaignId" value={campaignId} />
              <input type="hidden" name="reason" value="not_interested" />
              <button
                type="submit"
                title="Not interested"
                className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-ink-subtle hover:bg-sunken hover:text-ink"
              >
                <ThumbsDown aria-hidden className="size-3.5" />
                Not interested
              </button>
            </form>
            <form action={dismissPromotion}>
              <input type="hidden" name="campaignId" value={campaignId} />
              <input type="hidden" name="reason" value="hidden" />
              <button
                type="submit"
                title="Hide this promotion"
                className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-ink-subtle hover:bg-sunken hover:text-ink"
              >
                <EyeOff aria-hidden className="size-3.5" />
                Hide
              </button>
            </form>
          </div>
        )}
      </div>

      {showWhy && (
        <div className="mt-3 rounded-2xl bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
          <p>
            <span className="font-semibold text-ink">Why you&apos;re seeing this:</span>{" "}
            {matchReason ?? "Matches your profile interests or this community's approved promotion topics."}
          </p>
          <p className="mt-1">
            Approved by your community admin. GRPLY never shares your profile, requests, or contact details with
            businesses.{" "}
            {!preview && (
              <Link href="/me/edit" className="font-semibold text-primary-700 hover:underline">
                Manage promotion preferences
              </Link>
            )}
          </p>
        </div>
      )}
    </aside>
  );
}
