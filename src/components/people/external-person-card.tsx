import { Globe2, SearchCheck } from "lucide-react";
import { ConnectButton } from "@/components/connections/connect-button";
import { Avatar } from "@/components/ui/avatar";
import { SampleBadge } from "@/components/ui/badge";
import { OfferingChip } from "@/components/ui/chip";
import type { ConnectionState } from "@/lib/connections/rules";
import type { ExternalPerson } from "@/lib/data/external-search";

/**
 * Someone in another community. Only what they agreed to show other
 * communities: first name and initial, photo, and offerings marked for other
 * communities. Across communities there is never a profile to open, even after
 * they accept; contact follows their sharing choice.
 */
export function ExternalPersonCard({
  person,
  connection,
  canAsk,
  isSample,
}: {
  person: ExternalPerson;
  connection: ConnectionState;
  /** The viewer said yes to other communities themselves (needed to ask). */
  canAsk: boolean;
  isSample: boolean;
}) {
  const firstName = person.name.split(" ")[0];
  return (
    <article className="flex gap-3.5 rounded-2xl border border-line bg-surface p-4 sm:gap-4">
      <Avatar name={person.name} src={person.avatarUrl} size="lg" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="truncate text-[17px] font-bold text-ink">{person.name}</h3>
          {isSample && <SampleBadge />}
        </div>
        <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-ink-muted">
          <Globe2 aria-hidden className="size-4 shrink-0 text-primary-600" />
          {person.communityName ? `In ${person.communityName}` : "In another community"}
        </p>

        {(person.offering || person.otherOfferings.length > 0) && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label={`What ${firstName} offers`}>
            {person.offering && (
              <li className="max-w-full">
                <OfferingChip kind={person.offering.kind} label={person.offering.label} highlighted={person.offeringWords.length > 0} />
              </li>
            )}
            {person.otherOfferings.map((label) => (
              <li key={label} className="max-w-full">
                <span className="inline-flex h-8 max-w-full items-center rounded-full border border-line bg-surface px-3 text-sm text-ink">
                  <span className="truncate">{label}</span>
                </span>
              </li>
            ))}
          </ul>
        )}

        {person.reasons.length > 0 && (
          <p className="mt-3 inline-flex items-center gap-1 text-xs text-ink-subtle">
            <SearchCheck aria-hidden className="size-3.5 shrink-0 text-primary-600" />
            Matched {person.reasons.join(" and ")}
          </p>
        )}

        {/* Without the viewer's own yes there's nothing to offer here; the page explains how, once. */}
        {(canAsk || connection.kind !== "none") && (
          <div className="mt-3">
            <ConnectButton
              person={{ id: person.id, name: person.name }}
              state={connection}
              offering={person.offering ? { id: person.offering.id, label: person.offering.label } : null}
              size="sm"
              explainUnavailable
            />
          </div>
        )}
      </div>
    </article>
  );
}
