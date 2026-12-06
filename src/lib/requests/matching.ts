/**
 * "Neighbours who need what you offer": open requests that fit something
 * the viewer offers. Two explainable signals, strongest first:
 *   1. words   – a meaningful word from the offering appears in the request
 *                ("maths" in "Maths tutor for Class 8")
 *   2. topic   – the request's topic is one the viewer offers help in
 * No scores are shown; each match carries the reason in plain words.
 */

export type MatchableOffering = { label: string; kind: string; categorySlug: string | null };
export type MatchableRequest = {
  id: string;
  title: string;
  body: string | null;
  categorySlug: string;
  status: string;
  authorId: string | null;
  replierIds: string[];
};
export type NeedMatch<R> = { request: R; offering: string; reason: "words" | "topic" };

// Words too general to say anything about a match.
const STOP = new Set([
  "help", "helping", "service", "services", "class", "classes", "lesson", "lessons", "advice", "basics",
  "home", "small", "good", "with", "from", "your", "their", "near", "for", "and", "the", "kids", "sale",
  "fixes", "lends", "style", "weekend", "morning",
]);

const stem = (word: string) => word.replace(/(ing|es|s)$/, "");

function meaningfulWords(text: string) {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map(stem),
  );
}

export function matchNeeds<R extends MatchableRequest>(
  viewerId: string,
  offerings: MatchableOffering[],
  requests: R[],
  limit = 3,
): NeedMatch<R>[] {
  const helpful = offerings.filter((o) => o.kind !== "interest");
  if (helpful.length === 0) return [];

  const matches: NeedMatch<R>[] = [];
  for (const request of requests) {
    if (request.status !== "open" || request.authorId === viewerId || request.replierIds.includes(viewerId)) continue;

    const words = meaningfulWords(`${request.title} ${request.body ?? ""}`);
    const byWords = helpful.find((o) => [...meaningfulWords(o.label)].some((w) => words.has(w)));
    if (byWords) {
      matches.push({ request, offering: byWords.label, reason: "words" });
      continue;
    }
    const byTopic = helpful.find((o) => o.categorySlug && o.categorySlug === request.categorySlug);
    if (byTopic) matches.push({ request, offering: byTopic.label, reason: "topic" });
  }

  // Word matches first; the input order (newest first) is kept within each group.
  return [...matches.filter((m) => m.reason === "words"), ...matches.filter((m) => m.reason === "topic")].slice(0, limit);
}
