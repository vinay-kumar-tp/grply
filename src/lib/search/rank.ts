/**
 * Ranking and labelling search results. The database says which term groups
 * matched in the title, the description and the best reply; this decides
 * the order and how strongly to describe the match.
 *
 * Order: where it matched (title > description > reply only), then how many
 * of the searched words matched, then newest, then id (stable pages).
 */

export type MatchField = "title" | "body" | "reply";
export type SimilarityLabel = "very-similar" | "related";

export type SearchCandidate = {
  request_id: string;
  created_at: string;
  title_terms: string[];
  body_terms: string[];
  reply_terms: string[];
};

export type Ranked<C> = C & {
  field: MatchField;
  matchedWords: string[];
  /** Each matched word with the strongest place it matched, for honest "why" text. */
  matchedWhere: { word: string; field: MatchField }[];
  coverage: number;
  label: SimilarityLabel | null;
};

const FIELD_WEIGHT: Record<MatchField, number> = { title: 3, body: 2, reply: 1 };

/** "Very similar" only for strong title matches; never "duplicate". */
export function similarityLabel(field: MatchField, matched: number, searched: number): SimilarityLabel | null {
  if (searched === 0 || matched === 0) return null;
  const coverage = matched / searched;
  if (field === "title" && coverage >= 0.6 && (matched >= 2 || searched === 1)) return "very-similar";
  if (coverage >= 0.5 || (field !== "reply" && matched >= 2)) return "related";
  return null;
}

export function rankResults<C extends SearchCandidate>(candidates: C[], groups: string[]): Ranked<C>[] {
  const order = groups.map((g) => g.split("|")[0]);
  const ranked = candidates.map((candidate) => {
    const field: MatchField = candidate.title_terms.length
      ? "title"
      : candidate.body_terms.length
        ? "body"
        : "reply";
    const found = new Set([...candidate.title_terms, ...candidate.body_terms, ...candidate.reply_terms]);
    const matchedWords = order.filter((word) => found.has(word));
    const matchedWhere = matchedWords.map((word) => ({
      word,
      field: (candidate.title_terms.includes(word)
        ? "title"
        : candidate.body_terms.includes(word)
          ? "body"
          : "reply") as MatchField,
    }));
    return {
      ...candidate,
      field,
      matchedWords,
      matchedWhere,
      coverage: order.length ? matchedWords.length / order.length : 0,
      label: similarityLabel(field, matchedWords.length, order.length),
    };
  });

  return ranked.sort(
    (a, b) =>
      FIELD_WEIGHT[b.field] - FIELD_WEIGHT[a.field] ||
      b.matchedWords.length - a.matchedWords.length ||
      b.created_at.localeCompare(a.created_at) ||
      a.request_id.localeCompare(b.request_id),
  );
}

/** A short window of text around the first matched word, for result cards. */
export function excerpt(text: string, words: string[], length = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= length) return clean;
  const lower = clean.toLowerCase();
  const hits = words
    .map((w) => lower.indexOf(w.toLowerCase().slice(0, Math.max(4, Math.min(w.length, 6)))))
    .filter((i) => i >= 0);
  const at = hits.length ? Math.min(...hits) : 0;
  const start = Math.max(0, Math.min(at - 40, clean.length - length));
  const cut = clean.slice(start, start + length).trim();
  return `${start > 0 ? "…" : ""}${cut}${start + length < clean.length ? "…" : ""}`;
}

/** Split text into parts, marking words that start like a matched word (for <mark>). */
export function highlight(text: string, words: string[]): { text: string; match: boolean }[] {
  const stems = words
    .flatMap((w) => w.split(" "))
    .map((w) => w.toLowerCase().slice(0, Math.max(3, Math.min(w.length, 6))))
    .filter((s) => s.length >= 2);
  if (stems.length === 0) return [{ text, match: false }];
  return text.split(/(\s+)/).map((part) => {
    const word = part.toLowerCase().replace(/[^a-z0-9-]/g, "");
    return { text: part, match: word.length >= 2 && stems.some((s) => word.startsWith(s)) };
  });
}
