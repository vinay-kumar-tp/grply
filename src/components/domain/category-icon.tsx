import {
  Baby,
  Bike,
  CircleHelp,
  CookingPot,
  GraduationCap,
  Laptop,
  Package,
  Palette,
  PartyPopper,
  PawPrint,
  Search,
  Sparkles,
  Stethoscope,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { CATEGORY_LABELS, type CategorySlug } from "@/lib/categories";

export type { CategorySlug };

const icons: Record<CategorySlug, LucideIcon> = {
  tutors: GraduationCap,
  "home-repair": Wrench,
  health: Stethoscope,
  food: CookingPot,
  beauty: Sparkles,
  creative: Palette,
  "tech-help": Laptop,
  vehicles: Bike,
  "buy-sell": Package,
  "kids-family": Baby,
  pets: PawPrint,
  "lost-found": Search,
  events: PartyPopper,
  other: CircleHelp,
};

// Labels come from the shared list in lib/categories.ts.
export const categories = Object.fromEntries(
  (Object.keys(CATEGORY_LABELS) as CategorySlug[]).map((slug) => [
    slug,
    { label: CATEGORY_LABELS[slug], icon: icons[slug] },
  ]),
) as Record<CategorySlug, { label: string; icon: LucideIcon }>;

export function CategoryLabel({ slug }: { slug: CategorySlug }) {
  const { label, icon: Icon } = categories[slug];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
      <Icon aria-hidden className="size-4 text-primary-600" />
      {label}
    </span>
  );
}
