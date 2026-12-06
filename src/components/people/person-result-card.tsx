import { MapPin, SearchCheck } from "lucide-react";
import Link from "next/link";
import { Marked } from "@/components/domain/marked";
import { Avatar } from "@/components/ui/avatar";
import { CommunityBadge, SampleBadge } from "@/components/ui/badge";
import { OfferingChip } from "@/components/ui/chip";
import type { PersonResult } from "@/lib/data/people-search";

/** "a", "a and b", "a, b and c" */
function joinReasons(reasons: string[]) {
  if (reasons.length <= 1) return reasons.join("");
  return `${reasons.slice(0, -1).join(", ")} and ${reasons.at(-1)}`;
}

/**
 * One person in people search: who they are, the offering that matched,
 * and in plain words why they showed up. No contact details, no scores.
 */
export function PersonResultCard({
  person,
  communityName,
}: {
  person: PersonResult;
  /** Shown when the viewer belongs to more than one community. */
  communityName?: string;
}) {
  return (
    <Link
      href={`/p/${person.id}`}
      className="flex gap-3.5 rounded-2xl border border-line bg-surface p-4 transition-[border-color,box-shadow,transform] duration-150 hover:border-line-strong hover:shadow-soft active:scale-[0.995] sm:gap-4"
    >
      <Avatar name={person.name} src={person.avatarUrl} size="lg" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="truncate text-[17px] font-bold text-ink">{person.name}</h3>
          {person.isSample && <SampleBadge />}
        </div>
        {person.headline && (
          <p className="mt-0.5 text-sm text-ink-muted">
            <Marked text={person.headline} words={person.headlineWords} />
          </p>
        )}

        {person.offering && (
          <div className="mt-3">
            <OfferingChip kind={person.offering.kind} label={person.offering.label} highlighted />
            {person.offering.note && (
              <p className="mt-1.5 line-clamp-2 text-sm text-ink-muted">{person.offering.note}</p>
            )}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-subtle">
          {person.reasons.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <SearchCheck aria-hidden className="size-3.5 shrink-0 text-primary-600" />
              Matched {joinReasons(person.reasons)}
            </span>
          )}
          {person.locality && (
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden className="size-3.5 shrink-0" />
              {person.locality}
            </span>
          )}
          {communityName && <CommunityBadge name={communityName} />}
        </div>
      </div>
    </Link>
  );
}
