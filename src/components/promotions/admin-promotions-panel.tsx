"use client";

import { Check, ExternalLink, MapPin, Pause, ShieldAlert, SlidersHorizontal, Undo2, X } from "lucide-react";
import { useActionState, useState } from "react";
import {
  reviewCampaignApproval,
  saveCommunityPromoConfig,
  type PromoActionState,
} from "@/app/actions/promotions";
import { SponsoredCard } from "@/components/promotions/sponsored-card";
import { SampleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import type { AdminReviewItem, AudienceSegmentInfo } from "@/lib/data/promotions";
import type { FrequencyPolicy } from "@/lib/promotions/matching";

const statusLabel: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending review", cls: "bg-marigold-100 text-marigold-800" },
  approved: { label: "Approved", cls: "bg-success-50 text-success-700" },
  rejected: { label: "Rejected", cls: "bg-danger-50 text-danger-700" },
  changes_requested: { label: "Changes requested", cls: "bg-marigold-100 text-marigold-800" },
  paused: { label: "Paused", cls: "bg-sunken text-ink-muted" },
  revoked: { label: "Revoked", cls: "bg-danger-50 text-danger-700" },
};

export function AdminPromotionsPanel({
  communityName,
  reviews,
  segments,
  defaultSegments,
  policy,
}: {
  communityName: string;
  reviews: AdminReviewItem[];
  segments: AudienceSegmentInfo[];
  defaultSegments: string[];
  policy: FrequencyPolicy;
}) {
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const shown = filter === "pending" ? reviews.filter((r) => r.approvalStatus === "pending") : reviews;

  return (
    <div className="flex flex-col gap-6">
      <CommunityPromoSettingsForm
        communityName={communityName}
        segments={segments}
        defaultSegments={defaultSegments}
        policy={policy}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Submitted promotions ({reviews.length})</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilter("pending")}
            className={`h-9 rounded-full px-3.5 text-xs font-semibold ${
              filter === "pending"
                ? "bg-primary-600 text-white"
                : "border border-line-strong bg-surface text-ink-muted hover:bg-sunken"
            }`}
          >
            Pending ({reviews.filter((r) => r.approvalStatus === "pending").length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`h-9 rounded-full px-3.5 text-xs font-semibold ${
              filter === "all"
                ? "bg-primary-600 text-white"
                : "border border-line-strong bg-surface text-ink-muted hover:bg-sunken"
            }`}
          >
            All ({reviews.length})
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line-strong p-6 text-center text-[15px] text-ink-muted">
          {filter === "pending" ? "No pending promotions to review right now." : "No businesses have approached this community yet."}
        </p>
      ) : (
        <ul className="flex flex-col gap-5">
          {shown.map((item) => (
            <li key={item.approvalId}>
              <ReviewCard item={item} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewCard({ item }: { item: AdminReviewItem }) {
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState<PromoActionState, FormData>(reviewCampaignApproval, { status: "idle" });
  const badge = statusLabel[item.approvalStatus] ?? statusLabel.pending;

  return (
    <article className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-ink">{item.business.name}</h3>
            {item.business.isSample && <SampleBadge />}
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>{badge.label}</span>
          </div>
          <p className="mt-0.5 text-sm text-ink-muted">
            {item.categoryLabel}
            {item.subcategory ? ` · ${item.subcategory}` : ""} · {item.business.location}
          </p>
        </div>
        <span className="text-xs text-ink-subtle">
          {item.startDate} to {item.endDate}
        </span>
      </div>

      {item.categoryReviewLevel === "regulated" && (
        <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-marigold-300 bg-marigold-50 px-4 py-3 text-sm text-marigold-800">
          <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">Regulated category — extra review required</p>
            <p className="mt-0.5">{item.categoryPolicyNote}</p>
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-3 rounded-2xl bg-paper p-4 text-sm text-ink-muted">
        <p>
          <span className="font-semibold text-ink">About business:</span> {item.business.description}
        </p>
        <p>
          <span className="font-semibold text-ink">Products &amp; services:</span> {item.business.productsServices}
        </p>
        {item.business.serviceAreas.length > 0 && (
          <p className="flex items-center gap-1">
            <MapPin aria-hidden className="size-3.5 shrink-0" />
            <span>
              <span className="font-semibold text-ink">Service areas:</span> {item.business.serviceAreas.join(", ")}
            </span>
          </p>
        )}
        {item.audienceSegments.length > 0 && (
          <p>
            <span className="font-semibold text-ink">Target segments:</span> {item.audienceSegments.join(", ")}
          </p>
        )}
        {item.interestTags.length > 0 && (
          <p>
            <span className="font-semibold text-ink">Interest tags:</span> {item.interestTags.join(", ")}
          </p>
        )}
        {item.relevanceReason && (
          <p>
            <span className="font-semibold text-ink">Relevance stated by business:</span> &ldquo;{item.relevanceReason}&rdquo;
          </p>
        )}
        <p className="flex items-center gap-1.5">
          <span className="font-semibold text-ink">Destination ({item.destinationType}):</span>
          <a
            href={item.destinationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 truncate font-medium text-primary-700 hover:underline"
          >
            {item.destinationUrl}
            <ExternalLink aria-hidden className="size-3.5 shrink-0" />
          </a>
        </p>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">Creative preview</p>
        <SponsoredCard
          preview
          businessName={item.business.name}
          businessLogoUrl={item.business.logoUrl}
          headline={item.headline}
          description={item.description}
          creativeUrl={item.creativeUrl}
          promotedItem={item.promotedItem}
          categoryLabel={item.categoryLabel}
          offerText={item.offerText}
          serviceArea={item.serviceArea}
          destinationType={item.destinationType}
          destinationUrl={item.destinationUrl}
          isSample={item.business.isSample}
        />
      </div>

      {item.decisionReason && (
        <p className="mt-3 text-sm text-ink-muted">
          <span className="font-semibold text-ink">Previous decision note:</span> {item.decisionReason}
        </p>
      )}

      {state.status === "error" && (
        <p role="alert" className="mt-3 rounded-xl bg-danger-50 px-3 py-2 text-sm text-danger-700">
          {state.message}
        </p>
      )}

      <form action={action} className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
        <input type="hidden" name="approvalId" value={item.approvalId} />
        <Input
          name="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason (required for reject, request changes, or revoke)"
          aria-label="Decision reason"
        />
        <div className="flex flex-wrap gap-2">
          {item.approvalStatus !== "approved" && (
            <Button
              type="submit"
              name="decision"
              value="approve"
              size="sm"
              loading={pending}
              icon={<Check aria-hidden className="size-4" />}
            >
              Approve
            </Button>
          )}
          {item.approvalStatus === "approved" && (
            <Button
              type="submit"
              name="decision"
              value="pause"
              size="sm"
              variant="secondary"
              loading={pending}
              icon={<Pause aria-hidden className="size-4" />}
            >
              Pause
            </Button>
          )}
          <Button
            type="submit"
            name="decision"
            value="request_changes"
            size="sm"
            variant="secondary"
            loading={pending}
          >
            Request changes
          </Button>
          <Button
            type="submit"
            name="decision"
            value="reject"
            size="sm"
            variant="danger"
            loading={pending}
            icon={<X aria-hidden className="size-4" />}
          >
            Reject
          </Button>
          {item.approvalStatus === "approved" && (
            <Button
              type="submit"
              name="decision"
              value="revoke"
              size="sm"
              variant="danger"
              loading={pending}
              icon={<Undo2 aria-hidden className="size-4" />}
            >
              Revoke approval
            </Button>
          )}
        </div>
      </form>
    </article>
  );
}

function CommunityPromoSettingsForm({
  communityName,
  segments,
  defaultSegments,
  policy,
}: {
  communityName: string;
  segments: AudienceSegmentInfo[];
  defaultSegments: string[];
  policy: FrequencyPolicy;
}) {
  const [state, action, pending] = useActionState<PromoActionState, FormData>(saveCommunityPromoConfig, { status: "idle" });

  return (
    <details className="rounded-3xl border border-line bg-surface p-5">
      <summary className="flex cursor-pointer items-center gap-2 text-base font-bold text-ink">
        <SlidersHorizontal aria-hidden className="size-4 text-primary-600" />
        Community promotion settings for {communityName}
      </summary>
      <form action={action} className="mt-4 flex flex-col gap-4">
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">Community audience segments</p>
          <div className="flex flex-wrap gap-2">
            {segments.map((s) => (
              <label
                key={s.slug}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-paper px-3 py-1.5 text-sm"
              >
                <input
                  type="checkbox"
                  name="segments"
                  value={s.slug}
                  defaultChecked={defaultSegments.includes(s.slug)}
                  className="accent-primary-600"
                />
                <span>{s.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            <span className="block font-semibold text-ink">Max promotions per member per day</span>
            <Input name="maxDaily" type="number" min={0} max={10} defaultValue={policy.maxImpressionsPerDay} className="mt-1" />
          </label>
          <label className="text-sm">
            <span className="block font-semibold text-ink">Min organic items before/between promotions</span>
            <Input name="minGap" type="number" min={1} max={20} defaultValue={policy.minOrganicGap} className="mt-1" />
          </label>
        </div>

        {state.status === "done" && <p className="text-sm font-semibold text-success-700">Settings saved.</p>}
        {state.status === "error" && <p className="text-sm text-danger-600">{state.message}</p>}

        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={pending}>
            Save settings
          </Button>
        </div>
      </form>
    </details>
  );
}
