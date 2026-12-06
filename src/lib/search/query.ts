/**
 * Turning what someone typed into search terms. Deliberately simple and
 * explainable:
 *   1. lower-case, cap the length, turn known phrases into one word
 *      ("air conditioner" -> "ac")
 *   2. split into words, drop filler ("looking", "anyone", "please"...)
 *      and very short words
 *   3. add a few documented synonyms, so "AC" also finds "air conditioner"
 * The database does English word matching (tutors ~ tutor) and close-spelling
 * matching (electrican ~ electrician) on the resulting groups.
 */

export const MAX_QUERY_LENGTH = 200;
export const MAX_GROUPS = 8;
export const MIN_WORDS_FOR_SUGGESTIONS = 3;

/** Words that say nothing about what someone needs. */
export const FILLER = new Set([
  // asking words
  "looking", "look", "need", "needed", "needs", "want", "wanted", "require", "required", "searching",
  "anyone", "anybody", "someone", "somebody", "know", "knows", "recommend", "recommendation", "recommendations",
  "suggest", "suggestion", "suggestions", "advice", "please", "pls", "plz", "kindly", "thanks", "thank", "hi",
  "hello", "help", "urgent", "urgently", "asap", "good", "best", "reliable", "nice", "great", "trusted", "genuine",
  "find", "get", "got", "can", "could", "would", "should", "will", "any", "some", "nearby", "near", "around",
  // common English words
  "the", "an", "and", "or", "but", "for", "of", "to", "in", "on", "at", "by", "from", "with", "about", "into",
  "is", "are", "was", "were", "be", "been", "am", "do", "does", "did", "have", "has", "had", "it", "its",
  "this", "that", "these", "those", "there", "here", "who", "what", "where", "when", "how", "which", "why",
  "me", "my", "mine", "we", "our", "us", "you", "your", "he", "she", "him", "her", "they", "them", "their",
  "just", "also", "very", "really", "much", "many", "more", "most", "so", "too", "if", "as", "than", "then",
]);

/**
 * Synonym groups. The word a person typed is kept first (it's what we show
 * as "matched"); its alternatives follow. Kept small on purpose.
 */
export const SYNONYMS: string[][] = [
  ["ac", "air conditioner", "aircon"],
  ["tutor", "tuition", "teacher", "coaching"],
  ["electrician", "electrical", "wiring"],
  ["plumber", "plumbing", "leak"],
  ["maid", "house help", "domestic help"],
  ["fridge", "refrigerator"],
  ["doctor", "clinic", "paediatrician"],
  ["pest", "cockroach", "termite"],
  ["second-hand", "used"],
  ["tiffin", "lunch box", "meals"],
];

const PHRASES = SYNONYMS.flat().filter((alt) => alt.includes(" "));
const GROUP_OF = new Map<string, string[]>(SYNONYMS.flatMap((group) => group.map((alt) => [alt, group] as const)));

/** The meaningful words in a query, in order, without duplicates. */
export function tokenize(query: string): string[] {
  const full = String(query ?? "");
  let text = full.slice(0, MAX_QUERY_LENGTH).toLowerCase();
  // If we had to cut, drop the half word at the end.
  if (full.length > MAX_QUERY_LENGTH && /\S/.test(full[MAX_QUERY_LENGTH])) text = text.replace(/\S+$/, "");
  // Multi-word synonyms become a single token so they survive splitting.
  for (const phrase of PHRASES) text = text.replaceAll(phrase, phrase.replace(/ /g, "_"));

  const words: string[] = [];
  for (const raw of text.split(/[^a-z0-9_-]+/)) {
    const word = raw.replace(/^-+|-+$/g, "").replace(/_/g, " ");
    if (word.length < 2 || FILLER.has(word) || words.includes(word)) continue;
    words.push(word);
  }
  return words;
}

export function meaningfulWordCount(query: string) {
  return tokenize(query).length;
}

/**
 * Term groups for the database: "word|alternative|alternative". The typed
 * word comes first. At most MAX_GROUPS groups, at most 4 alternatives each.
 */
export function buildGroups(words: string[]): string[] {
  const groups: string[] = [];
  const seen = new Set<string>();
  for (const word of words) {
    const synonyms = GROUP_OF.get(word);
    const key = synonyms ? synonyms[0] : word;
    if (seen.has(key)) continue;
    seen.add(key);
    const alternatives = synonyms ? [word, ...synonyms.filter((s) => s !== word)] : [word];
    groups.push(alternatives.slice(0, 4).join("|"));
    if (groups.length === MAX_GROUPS) break;
  }
  return groups;
}

export function queryToGroups(query: string) {
  const words = tokenize(query);
  return { words, groups: buildGroups(words) };
}
