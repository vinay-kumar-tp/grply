import { Check, Heart, Lightbulb, Package, Wrench, type LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type OfferingKind = "service" | "skill" | "product" | "interest";

export const offeringKinds: Record<OfferingKind, { label: string; icon: LucideIcon; tone: string }> = {
  service: { label: "Service", icon: Wrench, tone: "text-primary-600" },
  skill: { label: "Skill", icon: Lightbulb, tone: "text-marigold-600" },
  product: { label: "Product", icon: Package, tone: "text-sky-700" },
  interest: { label: "Interest", icon: Heart, tone: "text-rose-600" },
};

type OfferingChipProps = {
  kind: OfferingKind;
  label: string;
  /** Highlight when it matches what the person searched for. */
  highlighted?: boolean;
  className?: string;
};

export function OfferingChip({ kind, label, highlighted = false, className }: OfferingChipProps) {
  const { icon: Icon, tone, label: kindLabel } = offeringKinds[kind];
  return (
    <span
      className={cn(
        "inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border px-3 text-sm font-medium",
        highlighted
          ? "border-primary-300 bg-primary-50 text-primary-900"
          : "border-line bg-surface text-ink",
        className,
      )}
    >
      <Icon aria-hidden className={cn("size-4 shrink-0", highlighted ? "text-primary-600" : tone)} />
      <span className="sr-only">{kindLabel}: </span>
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Selectable chip for pickers (onboarding, filters). */
export function ToggleChip({
  selected,
  className,
  children,
  ...props
}: Omit<ComponentProps<"button">, "type"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-[15px] font-medium",
        "transition-[background-color,border-color,color] duration-150 active:scale-[0.98]",
        selected
          ? "border-primary-600 bg-primary-600 text-white"
          : "border-line-strong bg-surface text-ink hover:bg-sunken",
        className,
      )}
      {...props}
    >
      {selected && <Check aria-hidden className="size-4" strokeWidth={3} />}
      {children}
    </button>
  );
}
