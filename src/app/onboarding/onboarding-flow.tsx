"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useState, useTransition } from "react";
import { saveProfile } from "@/app/actions/profile";
import { LogoMark } from "@/components/brand/logo";
import { BasicsSection, HelpSection, InterestsSection, PrivacySection } from "@/components/profile/editor-sections";
import { toPayload, type EditorState } from "@/components/profile/editor-state";
import { Avatar } from "@/components/ui/avatar";
import { SampleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { addCustomOfferings, customKinds, emptyCustomOfferings } from "@/lib/people/custom-offerings";
import { cn } from "@/lib/utils";

type Props = {
  community: { name: string; isSample: boolean; allowsDiscovery: boolean };
  neighbours: { name: string; avatarUrl: string | null }[];
  neighbourCount: number;
  offeredCount: number;
  initial: EditorState;
};

export function OnboardingFlow({ community, neighbours, neighbourCount, offeredCount, initial }: Props) {
  const [state, setState] = useState<EditorState>(initial);
  const [drafts, setDrafts] = useState(emptyCustomOfferings);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string>();
  const [saving, startSaving] = useTransition();

  const interestCount = state.offerings.filter((o) => o.kind === "interest").length;

  const steps = [
    {
      title: `Welcome to ${community.name}`,
      subtitle: "Set up your profile so neighbours know who you are. It takes about a minute.",
      body: <BasicsSection state={state} setState={setState} />,
      next: "Continue",
    },
    {
      title: "What can you help neighbours with?",
      subtitle:
        offeredCount > 0
          ? `Neighbours here already offer ${offeredCount} things. Skills, services, or things you sell or lend are how the right people find you.`
          : "Skills, services, or things you sell or lend. This is how the right people find you.",
      body: <HelpSection state={state} setState={setState} drafts={drafts} setDrafts={setDrafts} />,
      next: "Continue",
    },
    {
      title: "What are you into?",
      subtitle: "We'll point out neighbours who share your interests.",
      body: <InterestsSection state={state} setState={setState} />,
      next: interestCount > 0 ? "Continue" : "Skip for now",
    },
    {
      title: "You're in control",
      subtitle: "Choose who can see what. You can change this any time from your profile.",
      body: (
        <PrivacySection
          state={state}
          setState={setState}
          communityName={community.name}
          communityAllowsDiscovery={community.allowsDiscovery}
        />
      ),
      next: `Enter ${community.name}`,
    },
  ];

  const current = steps[step];
  const isLast = step === steps.length - 1;

  function goNext(skipHelp = false) {
    setError(undefined);
    if (step === 0 && !state.name.trim()) {
      setError("Please add your name so neighbours know who you are.");
      return;
    }
    if (step === 1) {
      if (!skipHelp) {
        const result = addCustomOfferings(state.offerings, drafts, customKinds, state.discoverable ? "external" : "community");
        if (result.offerings === undefined) {
          setError(result.error);
          return;
        }
        const offerings = result.offerings;
        setState((s) => ({ ...s, offerings }));
      }
      setDrafts(emptyCustomOfferings());
    }
    if (!isLast) {
      setStep(step + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    startSaving(async () => {
      const result = await saveProfile(toPayload(state), "onboarding");
      if (result && !result.ok) setError(result.message);
    });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line/70 bg-paper/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-3 px-4">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              aria-label="Back"
              className="-ml-2 grid size-10 place-items-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink"
            >
              <ArrowLeft aria-hidden className="size-5" />
            </button>
          ) : (
            <LogoMark />
          )}
          <div className="flex-1">
            <div
              className="flex gap-1.5"
              role="progressbar"
              aria-label="Profile setup"
              aria-valuemin={1}
              aria-valuemax={steps.length}
              aria-valuenow={step + 1}
            >
              {steps.map((s, i) => (
                <span
                  key={s.title}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors duration-300",
                    i <= step ? "bg-primary-600" : "bg-line",
                  )}
                />
              ))}
            </div>
          </div>
          <span className="text-xs font-semibold text-ink-subtle">
            {step + 1} of {steps.length}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-36 pt-8">
        {step === 0 && neighbours.length > 0 && (
          <div className="mb-6 flex items-center gap-3">
            <div className="flex -space-x-2">
              {neighbours.map((n) => (
                <Avatar key={n.name} name={n.name} src={n.avatarUrl} size="sm" />
              ))}
            </div>
            <p className="text-sm text-ink-muted">
              {neighbours[0].name.split(" ")[0]}
              {neighbourCount > 1 && ` and ${neighbourCount - 1} others`} are here
            </p>
            {community.isSample && <SampleBadge />}
          </div>
        )}

        <div key={step} className="animate-fade-up">
          <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight md:text-3xl">{current.title}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{current.subtitle}</p>
          <div className="mt-8">{current.body}</div>
        </div>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <div className="mx-auto max-w-xl px-4 py-3">
          {error && (
            <p role="alert" className="mb-2 text-sm font-medium text-danger-600">
              {error}
            </p>
          )}
          {step === 1 && (
            <p className="mb-2 text-xs text-ink-muted">Skip leaves unfinished entries out; items already added stay in your list.</p>
          )}
          <div className="flex gap-3">
            {step === 1 && (
              <Button size="lg" variant="secondary" className="flex-1" onClick={() => goNext(true)}>
                Skip for now
              </Button>
            )}
            <Button
              size="lg"
              className="flex-1"
              loading={saving}
              onClick={() => goNext()}
              icon={isLast ? <Check aria-hidden className="size-5" /> : undefined}
            >
              {saving ? "Saving your profile" : current.next}
              {!isLast && !saving && <ArrowRight aria-hidden className="size-5" />}
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
