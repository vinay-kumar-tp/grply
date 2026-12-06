import type { CategorySlug } from "@/lib/categories";

/**
 * A light, explainable keyword guess for the Ask form's topic. It only
 * pre-selects a chip the person can change; it never decides anything.
 */
const KEYWORDS: [CategorySlug, RegExp][] = [
  ["tutors", /\b(tutor|tuition|teacher|teach|class(es)?|coaching|maths?|science|english|lessons?|exam|boards?|cbse|icse)\b/i],
  ["home-repair", /\b(electrician|plumb\w*|leak\w*|repair\w*|carpenter|ac|air ?condition\w*|wiring|mcb|geyser|pest|cockroach\w*|termite|paint\w*|fix\w*)\b/i],
  ["health", /\b(doctor|paediatrician|pediatrician|dentist|clinic|hospital|fever|physio\w*|medicine|nurse)\b/i],
  ["food", /\b(tiffin|cook\w*|meals?|lunch|dinner|catering|baker\w*|cake|food)\b/i],
  ["beauty", /\b(yoga|salon|parlour|massage|gym|fitness|beauty)\b/i],
  ["creative", /\b(design\w*|photograph\w*|logo|interior\w*|architect)\b/i],
  ["tech-help", /\b(laptop|computer|phone|wifi|wi-fi|internet|printer|software|coding)\b/i],
  ["vehicles", /\b(car|scooter|bike|cycle|driver|driving|mechanic|activa|puncture)\b/i],
  ["buy-sell", /\b(sell\w*|buy\w*|second[- ]hand|used|lend\w*|borrow\w*|rent\w*|fridge|sofa|furniture)\b/i],
  ["kids-family", /\b(kids?|child(ren)?|baby|toddler|daycare|creche|playschool|summer camp|activities)\b/i],
  ["pets", /\b(dog|cat|pet|puppy|kitten|vet|walker)\b/i],
  ["lost-found", /\b(lost|found|missing)\b/i],
  ["events", /\b(event|match|cricket|party|festival|celebration|meetup|walk|game|tournament)\b/i],
];

export function guessCategory(text: string): CategorySlug | null {
  if (text.trim().length < 4) return null;
  let best: { slug: CategorySlug; hits: number } | null = null;
  for (const [slug, pattern] of KEYWORDS) {
    const hits = (text.match(new RegExp(pattern.source, "gi")) ?? []).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { slug, hits };
  }
  return best?.slug ?? null;
}
