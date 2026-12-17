/**
 * Ranking people results and explaining why each person matched.
 *
 * Order: a name match first (you searched for them), then what they offer
 * (services, skills, products), then what they do (headline), then
 * their "about" text; within that, more matched words first; then name and id
 * so results are stable. Personal interests are not provider offerings.
 */

export type PeopleCandidate = {
  user_id: string;
  display_name: string;
  name_terms: string[];
  headline_terms: string[];
  bio_terms: string[];
  offering_terms: string[];
  offering_kind: "service" | "skill" | "product" | "interest" | null;
  offering_label: string | null;
};

export type PeopleField = "name" | "offering" | "headline" | "bio";

const WEIGHT: Record<PeopleField, number> = { name: 5, offering: 4, headline: 3, bio: 1 };

const offeringReason = {
  service: "what they offer",
  product: "what they offer",
  skill: "what they know",
} as const;

export type RankedPerson<C> = C & { field: PeopleField; matchedWords: string[]; reasons: string[] };

/**
 * Where the search words were found, strongest first, in words that read
 * after "Matched": e.g. ["their name", "what they offer"]. The card itself
 * shows the matching offering and highlights the words, so these stay short.
 */
export function peopleReasons(c: PeopleCandidate): string[] {
  const reasons: string[] = [];
  if (c.name_terms.length) reasons.push("their name");
  if (
    c.offering_terms.length &&
    c.offering_kind &&
    c.offering_kind !== "interest" &&
    c.offering_label
  ) {
    reasons.push(offeringReason[c.offering_kind]);
  }
  if (c.headline_terms.length) reasons.push("what they do");
  if (c.bio_terms.length) reasons.push("their bio");
  return reasons;
}

export function bestField(c: PeopleCandidate): PeopleField {
  if (c.name_terms.length) return "name";
  if (c.offering_terms.length && c.offering_kind !== "interest") return "offering";
  if (c.headline_terms.length) return "headline";
  return "bio";
}

export function rankPeople<C extends PeopleCandidate>(
  candidates: C[],
  groups: string[],
): RankedPerson<C>[] {
  const order = groups.map((g) => g.split("|")[0]);
  return candidates
    .map((c) => {
      const providerTerms = c.offering_kind === "interest" ? [] : c.offering_terms;
      const found = new Set([...c.name_terms, ...c.headline_terms, ...c.bio_terms, ...providerTerms]);
      return {
        ...c,
        field: bestField(c),
        matchedWords: order.filter((w) => found.has(w)),
        reasons: peopleReasons(c),
      };
    })
    .sort(
      (a, b) =>
        WEIGHT[b.field] - WEIGHT[a.field] ||
        b.matchedWords.length - a.matchedWords.length ||
        a.display_name.localeCompare(b.display_name) ||
        a.user_id.localeCompare(b.user_id),
    );
}
