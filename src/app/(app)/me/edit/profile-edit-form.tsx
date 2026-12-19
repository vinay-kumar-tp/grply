"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { saveProfile } from "@/app/actions/profile";
import { BasicsSection, HelpSection, InterestsSection, PrivacySection } from "@/components/profile/editor-sections";
import { toPayload, type EditorState } from "@/components/profile/editor-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { addCustomOfferings, customKinds, emptyCustomOfferings } from "@/lib/people/custom-offerings";

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function ProfileEditForm({
  initial,
  communityName,
  communityAllowsDiscovery,
}: {
  initial: EditorState;
  communityName: string;
  communityAllowsDiscovery: boolean;
}) {
  const [state, setState] = useState(initial);
  const [drafts, setDrafts] = useState(emptyCustomOfferings);
  const [error, setError] = useState<string>();
  const [saving, startSaving] = useTransition();

  return (
    <form
      className="flex flex-col gap-5 pb-24 md:pb-0"
      onSubmit={(event) => {
        event.preventDefault();
        setError(undefined);
        if (!state.name.trim()) {
          setError("Please add your name.");
          return;
        }
        const additions = addCustomOfferings(state.offerings, drafts, customKinds, state.discoverable ? "external" : "community");
        if (additions.offerings === undefined) {
          setError(additions.error);
          return;
        }
        const offerings = additions.offerings;
        startSaving(async () => {
          const result = await saveProfile(toPayload({ ...state, offerings }), "edit");
          if (result && !result.ok) setError(result.message);
        });
      }}
    >
      <Card title="About you">
        <BasicsSection state={state} setState={setState} showBio />
      </Card>
      <Card title="How you can help" description="Choose who can see each one.">
        <HelpSection state={state} setState={setState} drafts={drafts} setDrafts={setDrafts} showVisibility />
      </Card>
      <Card title="Interests" description="Used to show you neighbours who share them. Visible to your community only.">
        <InterestsSection state={state} setState={setState} />
      </Card>
      <Card title="Privacy">
        <PrivacySection
          state={state}
          setState={setState}
          communityName={communityName}
          communityAllowsDiscovery={communityAllowsDiscovery}
        />
      </Card>

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-md md:static md:rounded-3xl md:border md:bg-surface md:px-5">
        {error && (
          <p role="alert" className="mb-2 text-sm font-medium text-danger-600">
            {error}
          </p>
        )}
        <div className="mx-auto flex max-w-2xl gap-3 md:justify-end">
          <Link href="/me" className={buttonVariants({ variant: "ghost", className: "flex-1 md:flex-none" })}>
            Cancel
          </Link>
          <Button type="submit" loading={saving} className="flex-[2] md:flex-none" icon={<Check aria-hidden className="size-4" />}>
            {saving ? "Saving" : "Save profile"}
          </Button>
        </div>
      </div>
    </form>
  );
}
