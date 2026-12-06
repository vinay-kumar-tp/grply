"use client";

import { Check, FlaskConical, HandHeart, MessageCircle, Search, Send, UserRound } from "lucide-react";
import { useActionState, useEffect, useMemo, useState } from "react";
import { createReply, type ReplyFormState } from "@/app/actions/participation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { REPLY_LIMITS, validateReply, type ReplyErrors, type ReplyKind } from "@/lib/replies/validation";
import { cn } from "@/lib/utils";

export type ComposerMember = { id: string; name: string; headline: string | null; offers: string[] };
export type ComposerOffering = { id: string; label: string };

type Props = {
  requestId: string;
  askerFirstName: string;
  members: ComposerMember[];
  myOfferings: ComposerOffering[];
  demoNote: boolean;
};

const kinds: { value: ReplyKind; label: string; hint: string; icon: typeof MessageCircle }[] = [
  { value: "answer", label: "Answer", hint: "Share what you know", icon: MessageCircle },
  { value: "recommend", label: "Recommend someone", hint: "Point to who can help", icon: UserRound },
  { value: "offer", label: "Offer to help", hint: "Help them yourself", icon: HandHeart },
];

export function ReplyComposer(props: Props) {
  const [state, formAction, pending] = useActionState<ReplyFormState, FormData>(createReply, { status: "idle" });

  // After posting, bring the new reply into view.
  useEffect(() => {
    if (state.status !== "posted") return;
    requestAnimationFrame(() =>
      document.getElementById(`reply-${state.replyId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }, [state]);

  return (
    <section aria-labelledby="help-heading" className="rounded-3xl border border-primary-200 bg-surface p-5 sm:p-6">
      <h2 id="help-heading" className="text-lg font-bold">
        Help {props.askerFirstName}
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Your reply stays here for the next neighbour with the same question.
      </p>
      {state.status === "posted" && (
        <p role="status" className="animate-fade-up mt-4 flex items-center gap-2 rounded-xl bg-success-50 px-4 py-2.5 text-sm font-semibold text-success-700">
          <Check aria-hidden className="size-4" />
          Reply posted. Thanks for helping.
        </p>
      )}
      {/* A new key after each post starts the fields fresh. */}
      <ComposerFields
        key={state.status === "posted" ? state.at : "draft"}
        {...props}
        formAction={formAction}
        pending={pending}
        serverErrors={state.status === "error" ? state.fieldErrors ?? {} : {}}
        serverMessage={state.status === "error" ? state.message : undefined}
      />
    </section>
  );
}

function ComposerFields({
  requestId,
  askerFirstName,
  members,
  myOfferings,
  demoNote,
  formAction,
  pending,
  serverErrors,
  serverMessage,
}: Props & {
  formAction: (formData: FormData) => void;
  pending: boolean;
  serverErrors: ReplyErrors;
  serverMessage?: string;
}) {
  const [kind, setKind] = useState<ReplyKind>("answer");
  const [target, setTarget] = useState<"member" | "outside">("member");
  const [body, setBody] = useState("");
  const [memberId, setMemberId] = useState("");
  const [query, setQuery] = useState("");
  const [ext, setExt] = useState({ name: "", trade: "", area: "" });
  const [offeringId, setOfferingId] = useState("");
  const [clientErrors, setClientErrors] = useState<ReplyErrors>({});
  // Editing a field clears its error straight away, whether it came from
  // this form or from the server.
  const [edited, setEdited] = useState<Set<keyof ReplyErrors>>(new Set());
  const clearError = (field: keyof ReplyErrors) => {
    setClientErrors((e) => ({ ...e, [field]: undefined }));
    setEdited((prev) => new Set(prev).add(field));
  };
  const visibleServer = Object.fromEntries(Object.entries(serverErrors).filter(([k]) => !edited.has(k as keyof ReplyErrors)));
  const errors: ReplyErrors = { ...visibleServer, ...clientErrors };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? members.filter((m) => [m.name, m.headline ?? "", ...m.offers].join(" ").toLowerCase().includes(q))
      : members;
    return list.slice(0, 6);
  }, [members, query]);
  const chosen = members.find((m) => m.id === memberId);

  const bodyLabel = kind === "answer" ? "Your answer" : kind === "recommend" ? "Why do you recommend them?" : "How can you help?";
  const bodyPlaceholder =
    kind === "answer"
      ? "What worked for you, what to watch out for…"
      : kind === "recommend"
        ? "They fixed our wiring last year and charged fairly."
        : "I can come over on Saturday morning. / I can lend you my drill.";

  return (
    <form
      action={formAction}
      noValidate
      onSubmit={(event) => {
        const found = validateReply({ kind, body, target, recommendedUserId: memberId, extName: ext.name, extTrade: ext.trade, extArea: ext.area });
        setClientErrors(found);
        setEdited(new Set());
        if (Object.keys(found).length > 0) event.preventDefault();
      }}
      className="mt-5 flex flex-col gap-5"
    >
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="recommendedUserId" value={kind === "recommend" && target === "member" ? memberId : ""} />
      <input type="hidden" name="offeringId" value={kind === "offer" ? offeringId : ""} />

      <div role="radiogroup" aria-label="How are you helping?" className="grid grid-cols-3 gap-2">
        {kinds.map(({ value, label, hint, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={kind === value}
            onClick={() => {
              setKind(value);
              setClientErrors({});
            }}
            className={cn(
              "flex flex-col items-center gap-1 rounded-2xl border px-2 py-3 text-center transition-colors",
              kind === value
                ? "border-primary-600 bg-primary-50 text-primary-900"
                : "border-line bg-surface text-ink-muted hover:bg-sunken",
            )}
          >
            <Icon aria-hidden className={cn("size-5", kind === value ? "text-primary-600" : "text-ink-subtle")} />
            <span className="text-[13px] font-semibold leading-tight text-ink">{label}</span>
            <span className="hidden text-xs leading-tight sm:block">{hint}</span>
          </button>
        ))}
      </div>

      {kind === "recommend" && (
        <div className="flex flex-col gap-3">
          <div role="radiogroup" aria-label="Who are you recommending?" className="flex gap-1.5">
            {(["member", "outside"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={target === t}
                onClick={() => setTarget(t)}
                className={cn(
                  "h-9 rounded-full px-4 text-sm font-medium transition-colors",
                  target === t ? "bg-ink text-white" : "bg-sunken text-ink-muted hover:text-ink",
                )}
              >
                {t === "member" ? "A neighbour on GRPLY" : "Someone not on GRPLY"}
              </button>
            ))}
          </div>

          {target === "member" ? (
            <div className="flex flex-col gap-2">
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
                <Input
                  aria-label="Find a neighbour"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or what they offer"
                  className="h-11 pl-10 text-[15px]"
                />
              </div>
              <div role="radiogroup" aria-label="Neighbour" className="flex flex-col gap-1.5">
                {filtered.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={memberId === m.id}
                    onClick={() => {
                      setMemberId(m.id);
                      setClientErrors((e) => ({ ...e, recommendedUserId: undefined }));
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                      memberId === m.id ? "border-primary-600 bg-primary-50" : "border-line hover:bg-sunken",
                    )}
                  >
                    <Avatar name={m.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{m.name}</span>
                      <span className="block truncate text-xs text-ink-muted">{m.offers.slice(0, 2).join(" · ") || m.headline}</span>
                    </span>
                    {memberId === m.id && <Check aria-hidden className="size-4 text-primary-600" />}
                  </button>
                ))}
                {filtered.length === 0 && <p className="px-1 text-sm text-ink-muted">No neighbour matches “{query}”.</p>}
              </div>
              {chosen && <p className="text-sm text-ink-muted">Recommending <span className="font-semibold text-ink">{chosen.name}</span>. Their profile will be linked.</p>}
              {errors.recommendedUserId && <p className="text-sm font-medium text-danger-600">{errors.recommendedUserId}</p>}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              <SmallField label="Name" name="extName" value={ext.name} max={REPLY_LIMITS.name} placeholder="Suresh" error={errors.extName}
                onChange={(v) => { setExt((x) => ({ ...x, name: v })); clearError("extName"); }} />
              <SmallField label="What they do" name="extTrade" value={ext.trade} max={REPLY_LIMITS.trade} placeholder="Electrician" error={errors.extTrade}
                onChange={(v) => { setExt((x) => ({ ...x, trade: v })); clearError("extTrade"); }} />
              <SmallField label="Area (optional)" name="extArea" value={ext.area} max={REPLY_LIMITS.area} placeholder="Siddapura" error={errors.extArea}
                onChange={(v) => { setExt((x) => ({ ...x, area: v })); clearError("extArea"); }} />
              <p className="text-sm text-ink-muted sm:col-span-3">
                No phone numbers or emails. If {askerFirstName} wants to reach them, they can ask you.
              </p>
            </div>
          )}
        </div>
      )}

      {kind === "offer" && myOfferings.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">
            Link something you offer <span className="font-normal text-ink-subtle">Optional</span>
          </p>
          <div role="radiogroup" aria-label="Your offering" className="flex flex-wrap gap-2">
            {myOfferings.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={offeringId === o.id}
                onClick={() => setOfferingId(offeringId === o.id ? "" : o.id)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
                  offeringId === o.id ? "border-primary-600 bg-primary-600 text-white" : "border-line-strong hover:bg-sunken",
                )}
              >
                {offeringId === o.id && <Check aria-hidden className="size-4" />}
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`reply-body-${requestId}`} className="text-sm font-semibold text-ink">
          {bodyLabel}
        </label>
        <Textarea
          id={`reply-body-${requestId}`}
          name="body"
          rows={3}
          value={body}
          maxLength={REPLY_LIMITS.bodyMax + 50}
          onChange={(e) => {
            setBody(e.target.value);
            clearError("body");
          }}
          placeholder={bodyPlaceholder}
          aria-invalid={errors.body ? true : undefined}
        />
        {errors.body && <p className="text-sm font-medium text-danger-600">{errors.body}</p>}
      </div>

      {demoNote && (
        <p className="flex items-start gap-2 rounded-xl bg-marigold-50 px-3 py-2 text-sm text-marigold-800">
          <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />
          Demo: after you reply, the sample asker will react with a simulated &ldquo;helpful&rdquo;, clearly labelled.
        </p>
      )}

      {serverMessage && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {serverMessage}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" loading={pending} disabled={pending} icon={<Send aria-hidden className="size-4" />}>
          {pending ? "Posting" : "Post reply"}
        </Button>
      </div>
    </form>
  );
}

function SmallField({
  label,
  name,
  value,
  max,
  placeholder,
  error,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  max: number;
  placeholder: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `field-${name}`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <Input
        id={id}
        name={name}
        value={value}
        maxLength={max + 10}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className="h-11 text-[15px]"
      />
      {error && <p className="text-sm font-medium text-danger-600">{error}</p>}
    </div>
  );
}
