"use client";

import { Building2, ChevronDown, FlaskConical, RotateCcw, Send, Sparkles } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createRequest, updateRequest, type RequestFormState } from "@/app/actions/requests";
import { categories } from "@/components/domain/category-icon";
import { SampleBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { CATEGORY_SLUGS, isCategorySlug, type CategorySlug } from "@/lib/categories";
import { guessCategory } from "@/lib/requests/category-guess";
import { REQUEST_LIMITS, validateRequest, type RequestErrors, type RequestField } from "@/lib/requests/validation";
import { cn } from "@/lib/utils";
import { SimilarRequests } from "./similar-requests";

type Community = { id: string; name: string; isSample: boolean };
type Values = { title: string; body: string; category: CategorySlug | "" };

export type RequestFormProps = {
  mode: "create" | "edit";
  communities: Community[];
  currentCommunityId: string;
  initial?: Values;
  requestId?: string;
  isGuest?: boolean;
};

export const draftKey = (communityId: string) => `grply:ask-draft:${communityId}`;

/** Ordered for asking: the most common needs first, "Other" last. */
const ORDER: CategorySlug[] = [
  "tutors", "home-repair", "health", "food", "kids-family", "buy-sell", "events",
  "tech-help", "vehicles", "pets", "beauty", "creative", "lost-found", "other",
];

function readDraft(communityId: string): Values | null {
  try {
    const saved = sessionStorage.getItem(draftKey(communityId));
    if (!saved) return null;
    const draft = JSON.parse(saved) as Partial<Values>;
    if (!draft.title && !draft.body) return null;
    return { title: draft.title ?? "", body: draft.body ?? "", category: isCategorySlug(draft.category) ? draft.category : "" };
  } catch {
    // Private browsing or a malformed draft: start fresh.
    return null;
  }
}

const noSubscription = () => () => {};

/**
 * Renders once the page is running in the browser, because the unfinished
 * draft lives in browser storage. Until then, a matching placeholder.
 */
export function RequestForm(props: RequestFormProps) {
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  if (!inBrowser) return <FormPlaceholder />;
  return <RequestFormFields {...props} />;
}

function FormPlaceholder() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Loading…</span>
      <div className="h-[72px] animate-pulse rounded-2xl bg-sunken" />
      <div className="h-14 animate-pulse rounded-xl bg-sunken" />
      <div className="h-32 animate-pulse rounded-xl bg-sunken" />
    </div>
  );
}

function RequestFormFields({ mode, communities, currentCommunityId, initial, requestId, isGuest }: RequestFormProps) {
  const empty: Values = { title: "", body: "", category: "" };
  const start = initial ?? empty;
  // Create mode picks up an unfinished request kept from earlier in this tab.
  const [draft] = useState(() => (mode === "create" ? readDraft(currentCommunityId) : null));
  const [values, setValues] = useState<Values>(draft ?? start);
  const [categoryChosen, setCategoryChosen] = useState(Boolean((draft ?? start).category));
  const [communityId, setCommunityId] = useState(currentCommunityId);
  const [pickingCommunity, setPickingCommunity] = useState(false);
  const [clientErrors, setClientErrors] = useState<RequestErrors>({});
  const [restored, setRestored] = useState(Boolean(draft));
  const formRef = useRef<HTMLFormElement>(null);

  const action = mode === "create" ? createRequest : updateRequest;
  const [state, formAction, pending] = useActionState<RequestFormState, FormData>(action, { status: "idle" });

  const community = communities.find((c) => c.id === communityId) ?? communities[0];
  const guess = useMemo(() => guessCategory(`${values.title} ${values.body}`), [values.title, values.body]);
  const category: CategorySlug | "" = categoryChosen ? values.category : values.category || guess || "";
  const dirty = values.title !== start.title || values.body !== start.body || category !== start.category;
  const serverErrors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const errors: RequestErrors = { ...serverErrors, ...clientErrors };

  // Create mode keeps an unfinished request for this tab, so it survives
  // opening another page (e.g. an existing discussion) and coming back.
  useEffect(() => {
    if (mode !== "create") return;
    try {
      if (values.title || values.body) {
        sessionStorage.setItem(draftKey(communityId), JSON.stringify({ ...values, category: categoryChosen ? values.category : "" }));
      } else {
        sessionStorage.removeItem(draftKey(communityId));
      }
    } catch {
      // Storage unavailable; the form still works.
    }
  }, [values, categoryChosen, communityId, mode]);

  // Warn before closing or reloading the tab with unsaved changes.
  useEffect(() => {
    if (!dirty || pending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers only show the warning when returnValue is set.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, pending]);

  function update(field: "title" | "body", value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    if (clientErrors[field]) setClientErrors((e) => ({ ...e, [field]: undefined }));
  }

  function chooseCategory(slug: CategorySlug) {
    setValues((v) => ({ ...v, category: slug }));
    setCategoryChosen(true);
    setClientErrors((e) => ({ ...e, category: undefined }));
  }

  function clearDraft() {
    setValues(empty);
    setCategoryChosen(false);
    setRestored(false);
    setClientErrors({});
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onSubmit={(event) => {
        const found = validateRequest({ ...values, category });
        setClientErrors(found);
        const first = (["title", "body", "category"] as RequestField[]).find((f) => found[f]);
        if (first) {
          event.preventDefault();
          formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
        }
      }}
      className="flex flex-col gap-6 pb-28 md:pb-0"
    >
      <input type="hidden" name="communityId" value={community.id} />
      <input type="hidden" name="category" value={category} />
      {requestId && <input type="hidden" name="requestId" value={requestId} />}

      {/* Where this goes */}
      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600">
            <Building2 aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
              {mode === "create" ? "Posting in" : "Posted in"}
            </p>
            <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
              {community.name}
              {community.isSample && <SampleBadge />}
            </p>
          </div>
          {mode === "create" && communities.length > 1 && (
            <button
              type="button"
              aria-expanded={pickingCommunity}
              onClick={() => setPickingCommunity((p) => !p)}
              className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-semibold text-primary-700 hover:bg-primary-50"
            >
              Change
              <ChevronDown aria-hidden className={cn("size-4 transition-transform", pickingCommunity && "rotate-180")} />
            </button>
          )}
        </div>
        {pickingCommunity && (
          <div role="radiogroup" aria-label="Community" className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
            {communities.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={c.id === community.id}
                onClick={() => {
                  setCommunityId(c.id);
                  setPickingCommunity(false);
                }}
                className={cn(
                  "rounded-xl px-3 py-2.5 text-left text-[15px]",
                  c.id === community.id ? "bg-primary-50 font-semibold text-primary-800" : "hover:bg-sunken",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
        {isGuest && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-marigold-50 px-3 py-2 text-sm text-marigold-800">
            <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />
            Demo: only you can see what you post here. In a real community, your neighbours would.
          </p>
        )}
      </section>

      {restored && (
        <p role="status" className="flex items-center justify-between gap-3 rounded-xl bg-sunken px-4 py-2.5 text-sm text-ink-muted">
          We kept your unfinished request.
          <button type="button" onClick={clearDraft} className="inline-flex items-center gap-1 font-semibold text-ink hover:underline">
            <RotateCcw aria-hidden className="size-3.5" />
            Start over
          </button>
        </p>
      )}

      {/* Title */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="request-title" className="text-[15px] font-semibold text-ink">
          What do you need?
        </label>
        <Input
          id="request-title"
          name="title"
          data-field="title"
          value={values.title}
          onChange={(e) => update("title", e.target.value)}
          maxLength={REQUEST_LIMITS.titleMax + 20}
          placeholder="e.g. Maths tutor for Class 8 near Jayanagar"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby="request-title-note"
          className="h-14 text-lg font-semibold"
          autoComplete="off"
        />
        <FieldNote id="request-title-note" error={errors.title} count={values.title.trim().length} max={REQUEST_LIMITS.titleMax}>
          One line that says what you&apos;re looking for.
        </FieldNote>
      </div>

      {/* Description */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="request-body" className="text-[15px] font-semibold text-ink">
          Details
        </label>
        <Textarea
          id="request-body"
          name="body"
          data-field="body"
          rows={5}
          value={values.body}
          onChange={(e) => update("body", e.target.value)}
          maxLength={REQUEST_LIMITS.bodyMax + 100}
          placeholder="When, where, budget in ₹, and anything that would help a neighbour answer."
          aria-invalid={errors.body ? true : undefined}
          aria-describedby="request-body-note"
        />
        <FieldNote id="request-body-note" error={errors.body} count={values.body.trim().length} max={REQUEST_LIMITS.bodyMax}>
          Don&apos;t include phone numbers. Neighbours reply here, and contact stays private.
        </FieldNote>
      </div>

      {/* Earlier requests that might already answer this */}
      <SimilarRequests
        title={values.title}
        body={values.body}
        communityId={community.id}
        communityName={community.name}
        excludeId={requestId}
        onSolved={() => {
          // Nothing new is posted, so the unfinished request is cleared.
          if (mode === "create") {
            try {
              sessionStorage.removeItem(draftKey(community.id));
            } catch {
              // Storage unavailable: nothing to clear.
            }
            setValues(empty);
            setCategoryChosen(false);
            setRestored(false);
          }
        }}
        onContinue={() => formRef.current?.querySelector<HTMLElement>('[data-field="title"]')?.focus()}
      />

      {/* Category */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[15px] font-semibold text-ink">Topic</legend>
        {!categoryChosen && guess && (
          <p className="-mt-1 mb-1 flex items-start gap-1.5 text-sm text-ink-muted">
            <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-marigold-500" />
            <span>
              Suggested from your words: <span className="font-semibold text-ink">{categories[guess].label}</span>. Change it
              if it&apos;s not right.
            </span>
          </p>
        )}
        <div role="radiogroup" aria-label="Topic" aria-describedby="request-category-error" className="flex flex-wrap gap-2">
          {ORDER.filter((slug) => CATEGORY_SLUGS.includes(slug)).map((slug, index) => {
            const { label, icon: Icon } = categories[slug];
            const selected = category === slug;
            return (
              <button
                key={slug}
                type="button"
                role="radio"
                aria-checked={selected}
                data-field={index === 0 ? "category" : undefined}
                onClick={() => chooseCategory(slug)}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors active:scale-[0.98]",
                  selected
                    ? "border-primary-600 bg-primary-600 text-white"
                    : "border-line-strong bg-surface text-ink hover:bg-sunken",
                )}
              >
                <Icon aria-hidden className={cn("size-4", selected ? "text-white" : "text-primary-600")} />
                {label}
              </button>
            );
          })}
        </div>
        {errors.category && (
          <p id="request-category-error" className="text-sm font-medium text-danger-600">
            {errors.category}
          </p>
        )}
      </fieldset>

      {state.status === "error" && state.message && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {state.message}
        </p>
      )}

      {/* Actions: sticky above the tab bar on phones */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-md md:static md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-2xl gap-3 md:justify-end">
          <Link
            href={mode === "create" ? "/community" : `/r/${requestId}`}
            onClick={(e) => {
              if (mode === "edit" && dirty && !window.confirm("Discard your changes?")) e.preventDefault();
            }}
            className={buttonVariants({ variant: "ghost", className: "flex-1 md:flex-none" })}
          >
            Cancel
          </Link>
          <Button
            type="submit"
            size="lg"
            loading={pending}
            disabled={pending}
            className="flex-[2] md:flex-none"
            icon={mode === "create" ? <Send aria-hidden className="size-4" /> : undefined}
          >
            {mode === "create" ? (pending ? "Posting" : "Post request") : pending ? "Saving" : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function FieldNote({
  id,
  error,
  count,
  max,
  children,
}: {
  id: string;
  error?: string;
  count: number;
  max: number;
  children: React.ReactNode;
}) {
  return (
    <div id={id} className="flex items-start justify-between gap-3 text-sm">
      {error ? <p className="font-medium text-danger-600">{error}</p> : <p className="text-ink-muted">{children}</p>}
      <span className={cn("shrink-0 tabular-nums", count > max ? "font-semibold text-danger-600" : "text-ink-subtle")}>
        {count}/{max}
      </span>
    </div>
  );
}
