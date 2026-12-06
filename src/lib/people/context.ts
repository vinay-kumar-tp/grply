import type { ContextType } from "@/components/ui/badge";
import { normalise } from "./offerings";

type ContextChip = { type: ContextType; label: string };

/**
 * Why someone might be relevant to the viewer, built only from real data:
 * communities they actually share and interests both people listed.
 * Never a score, never "verified".
 */
export function sharedContext({
  sharedCommunities,
  viewerInterests,
  memberInterests,
  limit = 3,
}: {
  sharedCommunities: string[];
  viewerInterests: string[];
  memberInterests: string[];
  limit?: number;
}): ContextChip[] {
  const chips: ContextChip[] = [];

  if (sharedCommunities.length === 1) {
    chips.push({ type: "community", label: `Both in ${sharedCommunities[0]}` });
  } else if (sharedCommunities.length > 1) {
    chips.push({ type: "community", label: `${sharedCommunities.length} communities in common` });
  }

  const mine = new Set(viewerInterests.map(normalise));
  for (const interest of memberInterests) {
    if (mine.has(normalise(interest))) chips.push({ type: "interest", label: `Also into ${interest.toLowerCase()}` });
  }

  return chips.slice(0, limit);
}

export function sharedInterests(viewerInterests: string[], memberInterests: string[]) {
  const mine = new Set(viewerInterests.map(normalise));
  return memberInterests.filter((interest) => mine.has(normalise(interest)));
}
