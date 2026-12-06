/**
 * The one list of request and offering categories. Mirrors the `categories`
 * table (slugs must match). Labels here are used by the Ask form, the feed,
 * filters and validation, so they never drift apart.
 */
export const CATEGORY_LABELS = {
  tutors: "Tutors & classes",
  "home-repair": "Home repair",
  health: "Health & doctors",
  food: "Food & tiffin",
  beauty: "Beauty & wellness",
  creative: "Design & creative",
  "tech-help": "Tech help",
  vehicles: "Vehicles",
  "buy-sell": "Buy, sell & lend",
  "kids-family": "Kids & family",
  pets: "Pets",
  "lost-found": "Lost & found",
  events: "Events & activities",
  other: "Other",
} as const;

export type CategorySlug = keyof typeof CATEGORY_LABELS;

export const CATEGORY_SLUGS = Object.keys(CATEGORY_LABELS) as CategorySlug[];

export const isCategorySlug = (value: unknown): value is CategorySlug =>
  typeof value === "string" && value in CATEGORY_LABELS;
