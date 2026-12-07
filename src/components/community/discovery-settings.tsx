"use client";

import { CheckCircle2, Globe2 } from "lucide-react";
import { useActionState, useState } from "react";
import { saveDiscoverySettings, type DiscoverySettingsState } from "@/app/actions/community";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

/**
 * Admin-only: whether members of this community may be found by other
 * communities that also take part. Each member still decides for themselves.
 */
export function DiscoverySettings({
  communityName,
  initial,
}: {
  communityName: string;
  initial: { discovery: boolean; showName: boolean };
}) {
  const [discovery, setDiscovery] = useState(initial.discovery);
  const [showName, setShowName] = useState(initial.showName);
  const [state, save, pending] = useActionState<DiscoverySettingsState, FormData>(saveDiscoverySettings, { status: "idle" });
  const changed = discovery !== initial.discovery || showName !== initial.showName;

  return (
    <section aria-labelledby="discovery-settings" className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <h2 id="discovery-settings" className="flex items-center gap-2 text-lg font-bold">
        <Globe2 aria-hidden className="size-5 text-primary-600" />
        Discovery beyond {communityName}
      </h2>
      <p className="mt-1 text-sm text-ink-muted">Only admins see this. It&apos;s off unless you turn it on.</p>

      <form action={save} className="mt-4 flex flex-col gap-4">
        {discovery && <input type="hidden" name="discovery" value="on" />}
        {showName && <input type="hidden" name="showName" value="on" />}
        <Switch
          checked={discovery}
          onChange={setDiscovery}
          label="Let members be found by other communities"
          description={
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>
                Members who also say yes can be found by people in other communities that take part, by their first name,
                photo and the offerings they mark for other communities. Never their bio, requests, replies or contact.
              </li>
              <li>Each member decides for themselves in their privacy settings. Nobody is included without saying yes.</li>
              <li>Members here can then search other communities that take part.</li>
              <li>Turning this off hides everyone from other communities straight away.</li>
            </ul>
          }
        />
        {discovery && (
          <Switch
            checked={showName}
            onChange={setShowName}
            label={`Show “${communityName}” next to those members`}
            description="Off: they appear as “In another community”."
          />
        )}

        {state.status === "error" && (
          <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
            {state.message}
          </p>
        )}
        {state.status === "saved" && !changed && (
          <p role="status" className="flex items-center gap-2 text-sm font-semibold text-success-700">
            <CheckCircle2 aria-hidden className="size-4" />
            Saved
          </p>
        )}
        <Button type="submit" variant="secondary" className="self-start" loading={pending} disabled={pending || !changed}>
          {pending ? "Saving" : "Save"}
        </Button>
      </form>
    </section>
  );
}
