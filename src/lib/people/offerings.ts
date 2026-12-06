import type { OfferingKind } from "@/components/ui/chip";
import type { CategorySlug } from "@/components/domain/category-icon";

export type Visibility = "community" | "external" | "hidden";

/** An offering as the profile editor and profile pages handle it. */
export type OfferingDraft = {
  kind: OfferingKind;
  label: string;
  categorySlug: CategorySlug | null;
  note: string;
  visibility: Visibility;
};

export const kindHeadings: Record<OfferingKind, string> = {
  service: "Services",
  skill: "Skills & know-how",
  product: "Sells, lends or gives away",
  interest: "Interests",
};

export const kindOrder: OfferingKind[] = ["service", "skill", "product", "interest"];

type Suggestion = { label: string; kind: OfferingKind; category: CategorySlug };

/** Things neighbours commonly help with in a Bengaluru society. */
export const helpSuggestions: Suggestion[] = [
  { label: "Maths tutoring", kind: "service", category: "tutors" },
  { label: "Spoken English", kind: "skill", category: "tutors" },
  { label: "Music lessons", kind: "service", category: "tutors" },
  { label: "Coding for kids", kind: "skill", category: "tech-help" },
  { label: "Laptop & phone help", kind: "skill", category: "tech-help" },
  { label: "Home baking", kind: "product", category: "food" },
  { label: "Tiffin service", kind: "service", category: "food" },
  { label: "Yoga classes", kind: "service", category: "beauty" },
  { label: "Graphic design", kind: "service", category: "creative" },
  { label: "Photography", kind: "service", category: "creative" },
  { label: "Interior design advice", kind: "skill", category: "creative" },
  { label: "Small electrical fixes", kind: "skill", category: "home-repair" },
  { label: "Plumbing advice", kind: "skill", category: "home-repair" },
  { label: "Tax filing help", kind: "skill", category: "other" },
  { label: "Tailoring & alterations", kind: "service", category: "other" },
  { label: "Pet sitting", kind: "service", category: "pets" },
  { label: "First aid know-how", kind: "skill", category: "health" },
  { label: "Driving lessons", kind: "service", category: "vehicles" },
];

export const interestSuggestions = [
  "Cricket",
  "Badminton",
  "Running",
  "Cycling",
  "Yoga",
  "Gardening",
  "Photography",
  "Reading",
  "Board games",
  "Carnatic music",
  "Cooking",
  "Trekking",
  "Movies",
  "Pets",
];

export const LIMITS = {
  offerings: 24,
  label: 60,
  note: 200,
  headline: 80,
  bio: 500,
  name: 60,
  locality: 60,
};

export const normalise = (label: string) => label.trim().toLowerCase().replace(/\s+/g, " ");
