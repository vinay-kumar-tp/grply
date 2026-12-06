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

// Mirrors the `categories` table seeded in the foundation migration.
export const categories = {
  tutors: { label: "Tutors & classes", icon: GraduationCap },
  "home-repair": { label: "Home repair", icon: Wrench },
  health: { label: "Health & doctors", icon: Stethoscope },
  food: { label: "Food & tiffin", icon: CookingPot },
  beauty: { label: "Beauty & wellness", icon: Sparkles },
  creative: { label: "Design & creative", icon: Palette },
  "tech-help": { label: "Tech help", icon: Laptop },
  vehicles: { label: "Vehicles", icon: Bike },
  "buy-sell": { label: "Buy, sell & lend", icon: Package },
  "kids-family": { label: "Kids & family", icon: Baby },
  pets: { label: "Pets", icon: PawPrint },
  "lost-found": { label: "Lost & found", icon: Search },
  events: { label: "Events & activities", icon: PartyPopper },
  other: { label: "Other", icon: CircleHelp },
} satisfies Record<string, { label: string; icon: LucideIcon }>;

export type CategorySlug = keyof typeof categories;

export function CategoryLabel({ slug }: { slug: CategorySlug }) {
  const { label, icon: Icon } = categories[slug];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
      <Icon aria-hidden className="size-4 text-primary-600" />
      {label}
    </span>
  );
}
