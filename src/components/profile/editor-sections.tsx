"use client";

import { Eye, EyeOff, Globe2, Lock, Plus, X } from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { OfferingChip, ToggleChip, offeringKinds } from "@/components/ui/chip";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { addCustomOfferings, customKinds, emptyCustomOfferings, type CustomKind, type CustomOfferings } from "@/lib/people/custom-offerings";
import { helpSuggestions, interestSuggestions, LIMITS, type Visibility } from "@/lib/people/offerings";
import { cn } from "@/lib/utils";
import { hasOffering, toggleOffering, type EditorState } from "./editor-state";
import Link from "next/link";

type SectionProps = { state: EditorState; setState: Dispatch<SetStateAction<EditorState>> };

export function BasicsSection({ state, setState, showBio = false }: SectionProps & { showBio?: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      <Field label="Your name" hint="Use the name your neighbours know you by.">
        {(props) => (
          <Input
            {...props}
            value={state.name}
            maxLength={LIMITS.name}
            autoComplete="name"
            onChange={(e) => setState((s) => ({ ...s, name: e.target.value }))}
          />
        )}
      </Field>
      <Field label="A line about you" optional hint="What you do, and where to find you. e.g. “Chartered accountant · D block”">
        {(props) => (
          <Input
            {...props}
            value={state.headline}
            maxLength={LIMITS.headline}
            placeholder="Software engineer · B block"
            onChange={(e) => setState((s) => ({ ...s, headline: e.target.value }))}
          />
        )}
      </Field>
      <Field label="Area" optional>
        {(props) => (
          <Input
            {...props}
            value={state.locality}
            maxLength={LIMITS.locality}
            placeholder="Jayanagar 4th Block"
            onChange={(e) => setState((s) => ({ ...s, locality: e.target.value }))}
          />
        )}
      </Field>
      {showBio && (
        <Field label="About you" optional hint="A few lines neighbours will see on your profile.">
          {(props) => (
            <Textarea
              {...props}
              value={state.bio}
              maxLength={LIMITS.bio}
              placeholder="Taught maths for 30 years, happy to help kids before their boards."
              onChange={(e) => setState((s) => ({ ...s, bio: e.target.value }))}
            />
          )}
        </Field>
      )}
      <div className="rounded-2xl border border-line bg-surface p-4">
        <Switch
          checked={state.promotionsEnabled !== false}
          onChange={(promotionsEnabled) => setState((s) => ({ ...s, promotionsEnabled }))}
          label="Show relevant community promotions on Home"
          description="Only promotions approved by your community admin and relevant to your interests or community appear, clearly labelled Sponsored. Businesses never see your profile, requests, or contact details."
        />
      </div>
    </div>
  );
}

/** "What can you help neighbours with?" Suggestions, your own, and optional details. */
export function HelpSection({
  state, setState, drafts, setDrafts, showVisibility = false,
}: SectionProps & {
  drafts: CustomOfferings;
  setDrafts: Dispatch<SetStateAction<CustomOfferings>>;
  showVisibility?: boolean;
}) {
  const [customKind, setCustomKind] = useState<CustomKind>("service");
  const [customError, setCustomError] = useState<string>();
  const chosen = state.offerings.filter((o) => o.kind !== "interest");
  const defaultVisibility: Visibility = state.discoverable ? "external" : "community";

  function addCustom() {
    if (!drafts[customKind].label.trim()) {
      setCustomError("Add a name before adding this to your list.");
      return;
    }
    const result = addCustomOfferings(state.offerings, drafts, [customKind], defaultVisibility);
    if (result.offerings === undefined) {
      setCustomError(result.error);
      return;
    }
    const offerings = result.offerings;
    setState((s) => ({ ...s, offerings }));
    setDrafts((current) => ({ ...current, [customKind]: emptyCustomOfferings()[customKind] }));
    setCustomError(undefined);
  }

  const fields = {
    service: { name: "Service name", example: "e.g. Tailoring and alterations", detail: "Availability or price", detailExample: "e.g. Weekday evenings, ₹200 onwards" },
    skill: { name: "Skill or know-how", example: "e.g. Graphic design", detail: "How can you help?", detailExample: "e.g. I can help review a poster" },
    product: { name: "Item name", example: "e.g. Kids' cycle", detail: "Condition or other details", detailExample: "e.g. Good condition, suitable for ages 6–9" },
  }[customKind];
  const draft = drafts[customKind];

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Suggestions" className="flex flex-wrap gap-2">
        {helpSuggestions.map((s) => (
          <ToggleChip
            key={s.label}
            selected={hasOffering(state.offerings, s.kind, s.label)}
            onClick={() =>
              setState((st) => ({
                ...st,
                offerings: toggleOffering(st.offerings, {
                  kind: s.kind,
                  label: s.label,
                  categorySlug: s.category,
                  note: "",
                  visibility: defaultVisibility,
                }),
              }))
            }
          >
            {s.label}
          </ToggleChip>
        ))}
      </div>

      <div className="rounded-2xl border border-dashed border-line-strong p-4">
        <p className="text-sm font-semibold text-ink">Something else?</p>
        <div className="mt-2 flex gap-1.5" role="radiogroup" aria-label="Type">
          {customKinds.map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={customKind === kind}
              onClick={() => { setCustomKind(kind); setCustomError(undefined); }}
              className={cn(
                "h-8 rounded-full px-3 text-sm font-medium transition-colors",
                customKind === kind ? "bg-ink text-white" : "bg-sunken text-ink-muted hover:text-ink",
              )}
            >
              {kind === "product" ? "Sell / lend" : offeringKinds[kind].label}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-3">
          <Field label={fields.name}>
            {(props) => (
              <Input {...props} value={draft.label} maxLength={LIMITS.label} placeholder={fields.example}
                onChange={(e) => setDrafts((d) => ({ ...d, [customKind]: { ...d[customKind], label: e.target.value } }))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }}
              />
            )}
          </Field>
          {customKind === "product" && (
            <Field label="Sell or lend?" optional>
              {(props) => (
                <select {...props} value={draft.productAction}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === "" || value === "sell" || value === "lend") {
                      setDrafts((d) => ({ ...d, product: { ...d.product, productAction: value } }));
                    }
                  }}
                  className="h-12 w-full rounded-xl border border-line-strong bg-surface px-4 text-base text-ink focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
                >
                  <option value="">Not specified</option>
                  <option value="sell">Sell</option>
                  <option value="lend">Lend</option>
                </select>
              )}
            </Field>
          )}
          <Field label={fields.detail} optional>
            {(props) => (
              <Input {...props} value={draft.detail} maxLength={customKind === "product" ? LIMITS.note - 14 : LIMITS.note}
                placeholder={fields.detailExample}
                onChange={(e) => setDrafts((d) => ({ ...d, [customKind]: { ...d[customKind], detail: e.target.value } }))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }}
              />
            )}
          </Field>
          {customError && <p role="alert" className="text-sm font-medium text-danger-700">{customError}</p>}
          <Button variant="secondary" className="self-start" icon={<Plus aria-hidden className="size-4" />} onClick={addCustom}>
            Add to my list
          </Button>
        </div>
      </div>

      {chosen.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">
            You offer {chosen.length} {chosen.length === 1 ? "thing" : "things"}
            <span className="font-normal text-ink-muted">. Add details so neighbours know when and how.</span>
          </p>
          <ul className="flex flex-col gap-2">
            {chosen.map((offering) => (
              <li key={`${offering.kind}-${offering.label}`} className="animate-fade-up rounded-2xl border border-line bg-surface p-3">
                <div className="flex items-center gap-2">
                  <OfferingChip kind={offering.kind} label={offering.label} highlighted className="min-w-0" />
                  <span className="flex-1" />
                  <button
                    type="button"
                    aria-label={`Remove ${offering.label}`}
                    onClick={() => setState((s) => ({ ...s, offerings: toggleOffering(s.offerings, offering) }))}
                    className="grid size-9 place-items-center rounded-full text-ink-subtle hover:bg-sunken hover:text-ink"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </div>
                <Input
                  aria-label={`Details for ${offering.label}`}
                  className="mt-2 h-11 text-[15px]"
                  value={offering.note}
                  maxLength={LIMITS.note}
                  placeholder={offering.kind === "service" ? "Optional: availability or price" : offering.kind === "skill" ? "Optional: how you can help" : "Optional: sell or lend, condition"}
                  onChange={(e) =>
                    setState((s) => ({
                      ...s,
                      offerings: s.offerings.map((o) => (o === offering ? { ...o, note: e.target.value } : o)),
                    }))
                  }
                />
                {showVisibility && (
                  <VisibilityPicker
                    value={offering.visibility}
                    onChange={(visibility) =>
                      setState((s) => ({
                        ...s,
                        offerings: s.offerings.map((o) => (o === offering ? { ...o, visibility } : o)),
                      }))
                    }
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-2xl border border-line bg-surface p-4">
        <Switch
          checked={state.promotionsEnabled !== false}
          onChange={(promotionsEnabled) => setState((s) => ({ ...s, promotionsEnabled }))}
          label="Show relevant community promotions on Home"
          description="Only promotions approved by your community admin and relevant to your interests or community appear, clearly labelled Sponsored. Businesses never see your profile, requests, or contact details."
        />
      </div>
    </div>
  );
}

const visibilityOptions: { value: Visibility; label: string; icon: typeof Eye }[] = [
  { value: "community", label: "My community", icon: Eye },
  { value: "external", label: "Also beyond it", icon: Globe2 },
  { value: "hidden", label: "Only me", icon: EyeOff },
];

function VisibilityPicker({ value, onChange }: { value: Visibility; onChange: (v: Visibility) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Who can see this">
      {visibilityOptions.map(({ value: option, label, icon: Icon }) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          onClick={() => onChange(option)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors",
            value === option ? "bg-primary-50 text-primary-800 ring-1 ring-primary-300" : "text-ink-muted hover:bg-sunken",
          )}
        >
          <Icon aria-hidden className="size-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}

export function InterestsSection({ state, setState }: SectionProps) {
  const [custom, setCustom] = useState("");
  const add = (label: string) =>
    setState((s) => ({
      ...s,
      offerings: toggleOffering(s.offerings, { kind: "interest", label, categorySlug: null, note: "", visibility: "community" }),
    }));
  const customInterests = state.offerings.filter(
    (o) => o.kind === "interest" && !interestSuggestions.some((s) => s.toLowerCase() === o.label.toLowerCase()),
  );

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Interests" className="flex flex-wrap gap-2">
        {[...interestSuggestions, ...customInterests.map((o) => o.label)].map((label) => (
          <ToggleChip key={label} selected={hasOffering(state.offerings, "interest", label)} onClick={() => add(label)}>
            {label}
          </ToggleChip>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          aria-label="Add another interest"
          value={custom}
          maxLength={LIMITS.label}
          placeholder="Add another, e.g. Bharatanatyam"
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (custom.trim().length >= 2 && !hasOffering(state.offerings, "interest", custom)) add(custom.trim());
              setCustom("");
            }
          }}
        />
        <Button
          variant="secondary"
          size="icon"
          className="size-12"
          aria-label="Add interest"
          onClick={() => {
            if (custom.trim().length >= 2 && !hasOffering(state.offerings, "interest", custom)) add(custom.trim());
            setCustom("");
          }}
        >
          <Plus aria-hidden className="size-5" />
        </Button>
      </div>
      <div className="rounded-2xl border border-line bg-surface p-4">
        <Switch
          checked={state.promotionsEnabled !== false}
          onChange={(promotionsEnabled) => setState((s) => ({ ...s, promotionsEnabled }))}
          label="Show relevant community promotions on Home"
          description="Only promotions approved by your community admin and relevant to your interests or community appear, clearly labelled Sponsored. Businesses never see your profile, requests, or contact details."
        />
      </div>
    </div>
  );
}

/** Who sees what, contact preference, and consent for cross-community discovery. */
export function PrivacySection({
  state,
  setState,
  communityName,
  communityAllowsDiscovery,
}: SectionProps & { communityName: string | null; communityAllowsDiscovery: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-3 rounded-2xl bg-paper p-4 text-sm text-ink-muted">
        <li className="flex gap-3">
          <Eye aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-600" />
          <span>
            <span className="font-semibold text-ink">Your profile</span> is visible only to members of{" "}
            {communityName ?? "your communities"}.
          </span>
        </li>
        <li className="flex gap-3">
          <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-600" />
          <span>
            <span className="font-semibold text-ink">Your contact details</span> are never shown on your profile.
            People you accept as connections see them only if you choose to share below.
          </span>
        </li>
        <li className="pl-7">
          <Link href="/privacy" target="_blank" className="font-semibold text-primary-700 hover:underline">
            Read the full privacy notice
          </Link>
        </li>
      </ul>

      <div className="flex flex-col gap-3">
        <p className="text-[15px] font-semibold text-ink">
          How should people reach you once you accept? <span className="font-normal text-ink-subtle">Optional</span>
        </p>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Contact method">
          {(["whatsapp", "phone", "email"] as const).map((method) => (
            <button
              key={method}
              type="button"
              role="radio"
              aria-checked={state.contactMethod === method}
              onClick={() =>
                setState((s) => ({
                  ...s,
                  contactMethod: method,
                  contactValue: s.contactMethod === method ? s.contactValue : "",
                }))
              }
              className={cn(
                "h-9 rounded-full px-4 text-sm font-medium transition-colors",
                state.contactMethod === method ? "bg-ink text-white" : "bg-sunken text-ink-muted hover:text-ink",
              )}
            >
              {method === "whatsapp" ? "WhatsApp" : method === "phone" ? "Phone" : "Email"}
            </button>
          ))}
        </div>
        <Input
          aria-label="Contact detail"
          value={state.contactValue}
          inputMode={state.contactMethod === "email" ? "email" : "tel"}
          placeholder={state.contactMethod === "email" ? "you@example.com" : "+91 98450 12345"}
          onChange={(e) => setState((s) => ({ ...s, contactValue: e.target.value }))}
        />
        <Switch
          checked={state.shareContact}
          onChange={(shareContact) => setState((s) => ({ ...s, shareContact }))}
          label="Share it with people I accept"
          description={
            state.shareContact
              ? "Only people whose request you accept, or who accept yours, can see it. Turn this off any time and it disappears for them straight away."
              : "Off: nobody sees it, not even your connections."
          }
        />
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4">
        <Switch
          checked={state.searchable}
          onChange={(searchable) => setState((s) => ({ ...s, searchable }))}
          label="Show me when neighbours search for people"
          description={
            <>
              Members of {communityName ?? "your communities"} can find you by name or by what you offer. Turn this off
              to stay out of people search and the member list. Your posts still show your name.
            </>
          }
        />
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4">
        <Switch
          checked={state.discoverable}
          onChange={(discoverable) =>
            setState((s) => ({
              ...s,
              discoverable,
              previewInCommunitySearch: discoverable && s.previewInCommunitySearch,
              // Keep "only me" items hidden; move the rest with the choice.
              offerings: s.offerings.map((o) =>
                o.kind === "interest" || o.visibility === "hidden"
                  ? o
                  : { ...o, visibility: discoverable ? "external" : "community" },
              ),
            }))
          }
          label="Let people in other communities find what I offer"
          description={
            <>
              People in other communities that also take part would see your first name, photo and what you offer, and
              could ask to connect. Never your interests, bio, requests or contact. Turn it off any time; it applies at
              once.
              {!state.searchable ? (
                <span className="mt-1 block text-marigold-800">
                  You&apos;re hidden from people search, so nobody outside can find you either.
                </span>
              ) : !communityAllowsDiscovery && communityName && (
                <span className="mt-1 block text-marigold-800">
                  {communityName} hasn&apos;t turned on discovery yet, so this only takes effect if its admin does.
                </span>
              )}
            </>
          }
        />
      </div>
      {state.discoverable && (
        <div className="rounded-2xl border border-line bg-surface p-4">
          <Switch
            checked={state.previewInCommunitySearch}
            onChange={(previewInCommunitySearch) => setState((s) => ({ ...s, previewInCommunitySearch }))}
            label="Include my offerings in community previews without naming me"
            description="Before an admin approves a search, people may see that this community has relevant offerings. Your name, contact and individual offerings are not shown. Off by default; change this any time."
          />
        </div>
      )}
      <div className="rounded-2xl border border-line bg-surface p-4">
        <Switch
          checked={state.promotionsEnabled !== false}
          onChange={(promotionsEnabled) => setState((s) => ({ ...s, promotionsEnabled }))}
          label="Show relevant community promotions on Home"
          description="Only promotions approved by your community admin and relevant to your interests or community appear, clearly labelled Sponsored. Businesses never see your profile, requests, or contact details."
        />
      </div>
    </div>
  );
}
