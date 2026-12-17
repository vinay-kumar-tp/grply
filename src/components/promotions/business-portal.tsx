"use client";

import { BarChart3, Building2, CheckCircle2, Eye, FlaskConical, Info, Pause, Play, Plus, Send, ShieldAlert } from "lucide-react";
import { useActionState, useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  saveBusinessProfile,
  saveCampaign,
  updateCampaignLifecycle,
  type BusinessFormState,
  type CampaignFormState,
  type PromoActionState,
} from "@/app/actions/promotions";
import { SponsoredCard } from "@/components/promotions/sponsored-card";
import { SampleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import type { AudienceSegmentInfo, BusinessProfile, CampaignAnalyticsRow, PromotionCampaign } from "@/lib/data/promotions";
import {
  calculateCtr,
  type BusinessCategoryInfo,
  type DestinationType,
} from "@/lib/promotions/validation";

const approvalBadge: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending admin review", cls: "bg-sunken text-ink-muted" },
  approved: { label: "Approved", cls: "bg-success-50 text-success-700" },
  rejected: { label: "Rejected", cls: "bg-danger-50 text-danger-700" },
  changes_requested: { label: "Changes requested", cls: "bg-marigold-100 text-marigold-800" },
  paused: { label: "Paused by admin", cls: "bg-sunken text-ink-muted" },
  revoked: { label: "Approval revoked", cls: "bg-danger-50 text-danger-700" },
};

const campaignStatusLabel: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted for review",
  approved: "Approved",
  rejected: "Rejected",
  active: "Active",
  paused: "Paused",
  completed: "Completed",
  revoked: "Revoked",
};

export function BusinessPortal({
  isGuest,
  businesses,
  campaigns,
  analytics,
  categories,
  segments,
  communities,
}: {
  isGuest: boolean;
  businesses: BusinessProfile[];
  campaigns: PromotionCampaign[];
  analytics: CampaignAnalyticsRow[];
  categories: BusinessCategoryInfo[];
  segments: AudienceSegmentInfo[];
  communities: { id: string; name: string; locality: string | null; isSample: true }[];
}) {
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(businesses[0]?.id ?? "new");
  const activeBusiness = businesses.find((b) => b.id === selectedBusinessId) ?? null;
  const [tab, setTab] = useState<"campaigns" | "analytics" | "profile">(
    businesses.length === 0 && !isGuest ? "profile" : "campaigns",
  );
  const [showNewCampaign, setShowNewCampaign] = useState(false);

  const visibleCampaigns = activeBusiness
    ? campaigns.filter((c) => c.businessId === activeBusiness.id)
    : campaigns;
  const visibleAnalytics = activeBusiness
    ? analytics.filter((a) => visibleCampaigns.some((c) => c.id === a.campaignId))
    : analytics;

  return (
    <div className="flex flex-col gap-6">
      {isGuest && (
        <Notice tone="info" icon={FlaskConical}>
          <span className="font-semibold">Sample preview:</span> Sign in with your existing GRPLY account to create a
          sample business profile and submit promotions to sample communities.
        </Notice>
      )}

      {businesses.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600">
              <Building2 aria-hidden className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold text-ink">{activeBusiness?.name ?? "New business"}</p>
              <p className="truncate text-xs text-ink-muted">
                {activeBusiness ? `${activeBusiness.location} · ${activeBusiness.isActive ? "Active" : "Inactive"}` : "Create a business profile"}
              </p>
            </div>
          </div>
          {!isGuest && (
            <div className="flex flex-wrap gap-2">
              {businesses.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBusinessId(b.id);
                    setShowNewCampaign(false);
                  }}
                  className={`h-9 rounded-full px-3 text-xs font-semibold transition-colors ${
                    b.id === selectedBusinessId
                      ? "bg-primary-600 text-white"
                      : "border border-line-strong bg-surface text-ink-muted hover:bg-sunken"
                  }`}
                >
                  {b.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSelectedBusinessId("new");
                  setTab("profile");
                }}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-line-strong px-3 text-xs font-semibold text-primary-700 hover:bg-primary-50"
              >
                <Plus aria-hidden className="size-3.5" />
                Add business
              </button>
            </div>
          )}
        </div>
      )}

      <div role="tablist" className="flex flex-wrap gap-2">
        {(
          [
            { id: "campaigns", label: "Campaigns" },
            { id: "analytics", label: "Analytics" },
            { id: "profile", label: activeBusiness ? "Business profile" : "Create business" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`h-10 rounded-full px-4 text-sm font-semibold transition-colors ${
              tab === t.id
                ? "bg-primary-600 text-white"
                : "border border-line-strong bg-surface text-ink-muted hover:bg-sunken"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <BusinessProfileForm
          key={activeBusiness?.id ?? "new"}
          business={activeBusiness}
          categories={categories}
          isGuest={isGuest}
          onSaved={(id) => {
            setSelectedBusinessId(id);
            setTab("campaigns");
          }}
        />
      )}

      {tab === "campaigns" && (
        <div className="flex flex-col gap-5">
          {!activeBusiness ? (
            <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-center">
              <p className="text-[15px] text-ink-muted">Create a business profile first to start creating promotions.</p>
              {!isGuest && (
                <Button className="mt-4" onClick={() => setTab("profile")}>
                  Create business profile
                </Button>
              )}
            </div>
          ) : (
            <>
              {!isGuest && (
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold">Your promotions</h2>
                  <Button
                    size="sm"
                    icon={<Plus aria-hidden className="size-4" />}
                    onClick={() => setShowNewCampaign((v) => !v)}
                  >
                    {showNewCampaign ? "Close form" : "New promotion"}
                  </Button>
                </div>
              )}

              {showNewCampaign && !isGuest && (
                <CampaignForm
                  business={activeBusiness}
                  categories={categories}
                  segments={segments}
                  communities={communities}
                  onSaved={() => setShowNewCampaign(false)}
                />
              )}

              {visibleCampaigns.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-line-strong p-5 text-[15px] text-ink-muted">
                  No promotions yet. Create one to approach a community for admin review.
                </p>
              ) : (
                <ul className="flex flex-col gap-4">
                  {visibleCampaigns.map((c) => {
                    const cat = categories.find((cat) => cat.slug === c.primaryCategory);
                    return (
                      <li key={c.id} className="rounded-3xl border border-line bg-surface p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-bold text-ink">{c.internalName}</h3>
                              {c.isSample && <SampleBadge />}
                              <span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                                {campaignStatusLabel[c.status] ?? c.status}
                              </span>
                            </div>
                            <p className="mt-0.5 text-sm text-ink-muted">
                              {c.headline} · {cat?.label ?? c.primaryCategory}
                            </p>
                            <p className="mt-0.5 text-xs text-ink-subtle">
                              {c.startDate} to {c.endDate} · Promoted: {c.promotedItem}
                            </p>
                          </div>
                          {!isGuest && (c.status === "active" || c.status === "paused") && (
                            <CampaignLifecycleForm campaignId={c.id} status={c.status} />
                          )}
                        </div>

                        <div className="mt-4">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                            Community approvals (independent per community)
                          </p>
                          {c.approvals.length === 0 ? (
                            <p className="text-sm text-ink-muted">Not submitted to any community yet.</p>
                          ) : (
                            <ul className="flex flex-col gap-2">
                              {c.approvals.map((a) => {
                                const badge = approvalBadge[a.status] ?? approvalBadge.pending;
                                return (
                                  <li
                                    key={a.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-paper px-3.5 py-2.5 text-sm"
                                  >
                                    <div>
                                      <span className="font-semibold text-ink">{a.communityName}</span>
                                      {a.decisionReason && (
                                        <p className="mt-0.5 text-xs text-ink-muted">Admin note: {a.decisionReason}</p>
                                      )}
                                    </div>
                                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
                                      {badge.label}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {tab === "analytics" && (
        <AnalyticsSection rows={visibleAnalytics} />
      )}
    </div>
  );
}

function CampaignLifecycleForm({ campaignId, status }: { campaignId: string; status: "active" | "paused" }) {
  const [state, action, pending] = useActionState<PromoActionState, FormData>(updateCampaignLifecycle, {
    status: "idle",
  });

  return (
    <div className="flex flex-col items-end gap-1">
      <form action={action}>
        <input type="hidden" name="campaignId" value={campaignId} />
        <input type="hidden" name="status" value={status === "active" ? "paused" : "active"} />
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          disabled={pending}
          icon={status === "active" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        >
          {pending ? "Saving..." : status === "active" ? "Pause" : "Resume"}
        </Button>
      </form>
      {state.status === "error" && (
        <p role="alert" className="max-w-56 text-right text-xs text-danger-700">
          {state.message}
        </p>
      )}
    </div>
  );
}

function BusinessProfileForm({
  business,
  categories,
  isGuest,
  onSaved,
}: {
  business: BusinessProfile | null;
  categories: BusinessCategoryInfo[];
  isGuest: boolean;
  onSaved: (id: string) => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState(business?.primaryCategory ?? "home-services");
  const catInfo = categories.find((c) => c.slug === selectedCategory);
  const [state, action, pending] = useActionState<BusinessFormState, FormData>(async (prev, fd) => {
    const res = await saveBusinessProfile(prev, fd);
    if (res.status === "saved") onSaved(res.businessId);
    return res;
  }, { status: "idle" });

  return (
    <form action={action} className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-bold">{business ? "Edit business profile" : "Create business profile"}</h2>
      {business && <input type="hidden" name="businessId" value={business.id} />}
      {state.status === "saved" && (
        <Notice tone="success" icon={CheckCircle2}>
          Business profile saved.
        </Notice>
      )}
      {state.status === "error" && state.message && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {state.message}
        </p>
      )}

      <Field label="Business name" error={state.status === "error" ? state.fieldErrors?.name : undefined}>
        {(props) => (
          <Input {...props} name="name" defaultValue={business?.name ?? ""} placeholder="e.g. Namma Home Tiffin" required />
        )}
      </Field>

      <Field label="Logo image URL" optional error={state.status === "error" ? state.fieldErrors?.logoUrl : undefined}>
        {(props) => (
          <Input {...props} name="logoUrl" defaultValue={business?.logoUrl ?? ""} placeholder="https://example.com/logo.png" />
        )}
      </Field>

      <Field label="Primary category" error={state.status === "error" ? state.fieldErrors?.primaryCategory : undefined}>
        {(props) => (
          <select
            {...props}
            name="primaryCategory"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-12 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-base text-ink"
          >
            {categories
              .filter((c) => c.reviewLevel !== "prohibited")
              .map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label} {c.reviewLevel === "regulated" ? "(Additional review)" : ""}
                </option>
              ))}
          </select>
        )}
      </Field>

      {catInfo?.reviewLevel === "regulated" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-marigold-300 bg-marigold-50 px-4 py-3 text-sm text-marigold-800">
          <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>{catInfo.policyNote}</span>
        </div>
      )}

      <Field label="Subcategory" optional>
        {(props) => (
          <Input {...props} name="subcategory" defaultValue={business?.subcategory ?? ""} placeholder="e.g. CBSE Maths & Science" />
        )}
      </Field>

      <Field label="About your business" error={state.status === "error" ? state.fieldErrors?.description : undefined}>
        {(props) => (
          <Textarea
            {...props}
            name="description"
            defaultValue={business?.description ?? ""}
            placeholder="Tell community members what you do and who you serve."
            required
          />
        )}
      </Field>

      <Field
        label="Products & services"
        error={state.status === "error" ? state.fieldErrors?.productsServices : undefined}
      >
        {(props) => (
          <Input
            {...props}
            name="productsServices"
            defaultValue={business?.productsServices ?? ""}
            placeholder="e.g. Home-cooked weekday lunch boxes, senior-friendly meals"
            required
          />
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business location" error={state.status === "error" ? state.fieldErrors?.location : undefined}>
          {(props) => (
            <Input
              {...props}
              name="location"
              defaultValue={business?.location ?? ""}
              placeholder="e.g. Jayanagar 4th Block, Bengaluru"
              required
            />
          )}
        </Field>
        <Field label="Service areas" optional hint="Comma-separated">
          {(props) => (
            <Input
              {...props}
              name="serviceAreas"
              defaultValue={business?.serviceAreas.join(", ") ?? ""}
              placeholder="Jayanagar, JP Nagar, Basavanagudi"
            />
          )}
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Website URL" optional error={state.status === "error" ? state.fieldErrors?.websiteUrl : undefined}>
          {(props) => (
            <Input {...props} name="websiteUrl" defaultValue={business?.websiteUrl ?? ""} placeholder="https://..." />
          )}
        </Field>
        <Field label="Enquiry contact" optional error={state.status === "error" ? state.fieldErrors?.enquiryValue : undefined}>
          {(props) => (
            <div className="flex gap-2">
              <select
                name="enquiryMethod"
                defaultValue={business?.enquiryMethod ?? "whatsapp"}
                aria-label="Enquiry method"
                className="h-12 rounded-xl border border-line-strong bg-surface px-2.5 text-sm text-ink"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="phone">Phone</option>
                <option value="email">Email</option>
              </select>
              <Input
                {...props}
                name="enquiryValue"
                defaultValue={business?.enquiryValue ?? ""}
                placeholder="98450 12345 or email"
              />
            </div>
          )}
        </Field>
      </div>

      {!isGuest && (
        <div className="flex justify-end">
          <Button type="submit" loading={pending}>
            {business ? "Save business profile" : "Create business profile"}
          </Button>
        </div>
      )}
    </form>
  );
}

function CampaignForm({
  business,
  categories,
  segments,
  communities,
  onSaved,
}: {
  business: BusinessProfile;
  categories: BusinessCategoryInfo[];
  segments: AudienceSegmentInfo[];
  communities: { id: string; name: string; locality: string | null; isSample: true }[];
  onSaved: () => void;
}) {
  const [{ today, nextMonth }] = useState(() => {
    const now = Date.now();
    return {
      today: new Date(now).toISOString().slice(0, 10),
      nextMonth: new Date(now + 30 * 86400 * 1000).toISOString().slice(0, 10),
    };
  });

  const [headline, setHeadline] = useState("");
  const [description, setDescription] = useState("");
  const [creativeUrl, setCreativeUrl] = useState("");
  const [localCreativePreview, setLocalCreativePreview] = useState<string | null>(null);
  const [creativeFileError, setCreativeFileError] = useState<string | null>(null);
  const localCreativeObjectUrl = useRef<string | null>(null);
  const localCreativeInput = useRef<HTMLInputElement | null>(null);
  const [promotedItem, setPromotedItem] = useState("");
  const [category, setCategory] = useState(business.primaryCategory);
  const [offerText, setOfferText] = useState("");
  const [serviceArea, setServiceArea] = useState(business.location);
  const [destinationType, setDestinationType] = useState<DestinationType>("website");
  const [destinationUrl, setDestinationUrl] = useState(business.websiteUrl ?? "https://");
  const [showPreview, setShowPreview] = useState(true);

  const [state, action, pending] = useActionState<CampaignFormState, FormData>(async (prev, fd) => {
    const res = await saveCampaign(prev, fd);
    if (res.status === "saved") onSaved();
    return res;
  }, { status: "idle" });

  const catInfo = categories.find((c) => c.slug === category);

  useEffect(
    () => () => {
      if (localCreativeObjectUrl.current) URL.revokeObjectURL(localCreativeObjectUrl.current);
    },
    [],
  );

  function clearLocalCreativePreview() {
    if (localCreativeObjectUrl.current) URL.revokeObjectURL(localCreativeObjectUrl.current);
    localCreativeObjectUrl.current = null;
    setLocalCreativePreview(null);
    setCreativeFileError(null);
    if (localCreativeInput.current) localCreativeInput.current.value = "";
  }

  function handleCreativeFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      clearLocalCreativePreview();
      setCreativeFileError("Choose a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      clearLocalCreativePreview();
      setCreativeFileError("Choose an image smaller than 5 MB.");
      return;
    }

    if (localCreativeObjectUrl.current) URL.revokeObjectURL(localCreativeObjectUrl.current);
    const objectUrl = URL.createObjectURL(file);
    localCreativeObjectUrl.current = objectUrl;
    setLocalCreativePreview(objectUrl);
    setCreativeFileError(null);
  }

  return (
    <form action={action} className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <input type="hidden" name="businessId" value={business.id} />
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold">Create promotion</h3>
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 hover:underline"
        >
          <Eye aria-hidden className="size-4" />
          {showPreview ? "Hide preview" : "Show preview"}
        </button>
      </div>

      {state.status === "error" && state.message && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {state.message}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Campaign name (internal)" error={state.status === "error" ? state.fieldErrors?.internalName : undefined}>
          {(props) => <Input {...props} name="internalName" placeholder="e.g. Summer Maths Batch 2027" required />}
        </Field>
        <Field label="Product or service promoted" error={state.status === "error" ? state.fieldErrors?.promotedItem : undefined}>
          {(props) => (
            <Input
              {...props}
              name="promotedItem"
              value={promotedItem}
              onChange={(e) => setPromotedItem(e.target.value)}
              placeholder="e.g. Small-group Class 10 Maths"
              required
            />
          )}
        </Field>
      </div>

      <Field label="Public promotional headline" error={state.status === "error" ? state.fieldErrors?.headline : undefined}>
        {(props) => (
          <Input
            {...props}
            name="headline"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Evening CBSE Maths batches starting in Jayanagar"
            required
          />
        )}
      </Field>

      <Field label="Promotional description" error={state.status === "error" ? state.fieldErrors?.description : undefined}>
        {(props) => (
          <Textarea
            {...props}
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Clear, honest summary of what you offer, timings, and who it helps."
            required
          />
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" error={state.status === "error" ? state.fieldErrors?.primaryCategory : undefined}>
          {(props) => (
            <select
              {...props}
              name="primaryCategory"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-12 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-base text-ink"
            >
              {categories
                .filter((c) => c.reviewLevel !== "prohibited")
                .map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
            </select>
          )}
        </Field>
        <Field label="Subcategory" optional>
          {(props) => <Input {...props} name="subcategory" placeholder="Optional" />}
        </Field>
      </div>

      {catInfo?.reviewLevel === "regulated" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-marigold-300 bg-marigold-50 px-4 py-3 text-sm text-marigold-800">
          <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>{catInfo.policyNote}</span>
        </div>
      )}

      <div>
        <p className="mb-2 text-sm font-semibold text-ink">Relevant audience segments</p>
        <div className="flex flex-wrap gap-2">
          {segments.map((seg) => (
            <label
              key={seg.slug}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-paper px-3 py-1.5 text-sm"
            >
              <input type="checkbox" name="audienceSegments" value={seg.slug} className="accent-primary-600" />
              <span>{seg.label}</span>
            </label>
          ))}
        </div>
        {state.status === "error" && state.fieldErrors?.audienceSegments && (
          <p className="mt-1.5 text-sm text-danger-600">{state.fieldErrors.audienceSegments}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Interest tags" optional hint="Comma-separated (e.g. Maths, Gardening, Cycling)">
          {(props) => <Input {...props} name="interestTags" placeholder="Maths, Coaching, Boards" />}
        </Field>
        <Field
          label="Creative image URL"
          optional
          hint="Optional alternative; this URL is saved with the campaign."
          error={state.status === "error" ? state.fieldErrors?.creativeUrl : undefined}
        >
          {(props) => (
            <Input
              {...props}
              name="creativeUrl"
              value={creativeUrl}
              onChange={(e) => setCreativeUrl(e.target.value)}
              placeholder="https://example.com/banner.jpg"
            />
          )}
        </Field>
      </div>

      <Field
        label="Choose a temporary image from this device"
        optional
        hint="PNG, JPEG or WebP up to 5 MB. This local preview is not uploaded or saved and disappears when you leave or reload this page."
        error={creativeFileError ?? undefined}
      >
        {(props) => (
          <input
            {...props}
            ref={localCreativeInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleCreativeFileChange}
            className="block w-full text-sm text-ink-muted file:mr-3 file:rounded-full file:border-0 file:bg-primary-50 file:px-4 file:py-2 file:font-semibold file:text-primary-700 hover:file:bg-primary-100"
          />
        )}
      </Field>
      {localCreativePreview && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary-50 px-3.5 py-2.5 text-sm text-primary-800">
          <span className="inline-flex items-center gap-2">
            <Info aria-hidden className="size-4 shrink-0" />
            Temporary local preview selected; it will not be saved with the campaign.
          </span>
          <button
            type="button"
            onClick={clearLocalCreativePreview}
            className="min-h-9 rounded-full px-3 font-semibold hover:bg-primary-100"
          >
            Remove
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Service area" optional>
          {(props) => (
            <Input
              {...props}
              name="serviceArea"
              value={serviceArea}
              onChange={(e) => setServiceArea(e.target.value)}
              placeholder="Jayanagar"
            />
          )}
        </Field>
        <Field label="Geographic targeting" optional hint="Comma-separated localities">
          {(props) => <Input {...props} name="geoTargeting" placeholder="Jayanagar, Bengaluru" />}
        </Field>
        <Field label="Offer or discount" optional>
          {(props) => (
            <Input
              {...props}
              name="offerText"
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              placeholder="e.g. Free trial class"
            />
          )}
        </Field>
      </div>

      <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
        <input type="checkbox" name="requiresGeoMatch" className="accent-primary-600" />
        Require geographic match with the community or member locality
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" error={state.status === "error" ? state.fieldErrors?.startDate : undefined}>
          {(props) => <Input {...props} type="date" name="startDate" defaultValue={today} required />}
        </Field>
        <Field label="End date" error={state.status === "error" ? state.fieldErrors?.endDate : undefined}>
          {(props) => <Input {...props} type="date" name="endDate" defaultValue={nextMonth} required />}
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Destination type">
          {(props) => (
            <select
              {...props}
              name="destinationType"
              value={destinationType}
              onChange={(e) => setDestinationType(e.target.value as DestinationType)}
              className="h-12 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-base text-ink"
            >
              <option value="website">Business website</option>
              <option value="product_page">Product / service page</option>
              <option value="enquiry">Enquiry destination</option>
            </select>
          )}
        </Field>
        <Field label="Destination URL" error={state.status === "error" ? state.fieldErrors?.destinationUrl : undefined}>
          {(props) => (
            <Input
              {...props}
              name="destinationUrl"
              value={destinationUrl}
              onChange={(e) => setDestinationUrl(e.target.value)}
              placeholder="https://..."
              required
            />
          )}
        </Field>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-ink">Communities to approach</p>
        {communities.length === 0 ? (
          <p className="text-sm text-ink-muted">No sample communities are available for this prototype right now.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {communities.map((c) => (
              <label
                key={c.id}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-paper px-3 py-1.5 text-sm"
              >
                <input type="checkbox" name="communityIds" value={c.id} className="accent-primary-600" />
                <span>
                  {c.name}
                  {c.locality ? ` (${c.locality})` : ""}
                </span>
                <SampleBadge />
              </label>
            ))}
          </div>
        )}
        {state.status === "error" && state.fieldErrors?.communityIds && (
          <p className="mt-1.5 text-sm text-danger-600">{state.fieldErrors.communityIds}</p>
        )}
      </div>

      <Field label="Why is this relevant to these communities?" optional>
        {(props) => (
          <Input
            {...props}
            name="relevanceReason"
            placeholder="Helps community admins review your request faster."
          />
        )}
      </Field>

      {showPreview && (
        <div className="rounded-2xl bg-paper p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
            Sample preview for community members
          </p>
          <SponsoredCard
            preview
            isSample
            businessName={business.name}
            businessLogoUrl={business.logoUrl}
            headline={headline || "Your promotional headline"}
            description={description || "Your promotional description appears here."}
            creativeUrl={localCreativePreview || creativeUrl || null}
            promotedItem={promotedItem || business.productsServices}
            categoryLabel={catInfo?.label ?? category}
            offerText={offerText || null}
            serviceArea={serviceArea || null}
            destinationType={destinationType}
            destinationUrl={destinationUrl}
          />
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" name="intent" value="draft" variant="secondary" loading={pending}>
          Save draft
        </Button>
        <Button type="submit" name="intent" value="submit" loading={pending} icon={<Send aria-hidden className="size-4" />}>
          Submit for admin review
        </Button>
      </div>
    </form>
  );
}

function AnalyticsSection({ rows }: { rows: CampaignAnalyticsRow[] }) {
  const totalImpressions = rows.reduce((s, r) => s + r.impressions, 0);
  const totalClicks = rows.reduce((s, r) => s + r.clicks, 0);
  const hasDemo = rows.some((r) => r.isDemo);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">Impressions</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{totalImpressions}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">Clicks</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{totalClicks}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">Click rate</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{calculateCtr(totalImpressions, totalClicks)}</p>
        </div>
      </div>

      <p className="flex items-start gap-2 rounded-2xl bg-paper px-4 py-3 text-sm text-ink-muted">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-600" />
        <span>
          Totals are aggregate counts only—member names, profiles, and contact details are never shared. Clicks measure
          taps on your link, not purchases or qualified enquiries.
          {hasDemo && " Metrics marked Sample are simulated demo activity."}
        </span>
      </p>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong p-6 text-center text-[15px] text-ink-muted">
          <BarChart3 aria-hidden className="mx-auto mb-2 size-6 text-ink-subtle" />
          No campaign performance data yet.
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r, i) => (
            <li key={`${r.campaignId}:${r.communityId ?? i}`} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-ink">{r.internalName}</p>
                    {r.isDemo && <SampleBadge />}
                  </div>
                  <p className="text-sm text-ink-muted">
                    {r.communityName ?? "No community selected"} ·{" "}
                    {r.approvalStatus ? (approvalBadge[r.approvalStatus]?.label ?? r.approvalStatus) : r.campaignStatus}
                  </p>
                  <p className="text-xs text-ink-subtle">
                    {r.startDate} to {r.endDate}
                  </p>
                </div>
                <div className="flex gap-5 text-right text-sm">
                  <div>
                    <p className="text-xs text-ink-subtle">Impressions</p>
                    <p className="font-bold text-ink">{r.impressions}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-subtle">Clicks</p>
                    <p className="font-bold text-ink">{r.clicks}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-subtle">CTR</p>
                    <p className="font-bold text-primary-700">{calculateCtr(r.impressions, r.clicks)}</p>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
