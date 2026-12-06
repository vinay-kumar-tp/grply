import { MapPin, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { CategoryLabel } from "@/components/domain/category-icon";
import { Avatar } from "@/components/ui/avatar";
import { ContextChip, SampleBadge, type ContextType } from "@/components/ui/badge";
import { OfferingChip, offeringKinds } from "@/components/ui/chip";
import type { Person } from "@/lib/data/people";
import { kindHeadings, kindOrder } from "@/lib/people/offerings";

/**
 * A person's profile, organised around what they can help with, so a
 * neighbour can tell in seconds whether this is the right person.
 */
export function ProfileView({
  person,
  context = [],
  footer,
  showVisibility = false,
}: {
  person: Person;
  context?: { type: ContextType; label: string }[];
  footer?: ReactNode;
  /** On your own profile, show who can see each item. */
  showVisibility?: boolean;
}) {
  const groups = kindOrder
    .map((kind) => ({ kind, items: person.offerings.filter((o) => o.kind === kind) }))
    .filter((group) => group.items.length > 0);

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface">
      <header className="relative px-5 pb-5 pt-6 sm:px-6">
        <div aria-hidden className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-primary-50 to-surface" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end">
          <Avatar name={person.name} src={person.avatarUrl} size="xl" className="shadow-soft" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight">{person.name}</h1>
              {person.isSample && <SampleBadge />}
            </div>
            {person.headline && <p className="mt-0.5 text-[15px] text-ink-muted">{person.headline}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-subtle">
              {person.locality && (
                <span className="inline-flex items-center gap-1">
                  <MapPin aria-hidden className="size-4" />
                  {person.locality}
                </span>
              )}
              {person.role === "admin" && (
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck aria-hidden className="size-4" />
                  Community admin
                </span>
              )}
            </div>
          </div>
        </div>

        {context.length > 0 && (
          <div className="relative mt-4 flex flex-wrap gap-1.5">
            {context.map((chip) => (
              <ContextChip key={chip.label} type={chip.type}>
                {chip.label}
              </ContextChip>
            ))}
          </div>
        )}

        {person.bio && <p className="relative mt-4 text-[15px] leading-relaxed text-ink">{person.bio}</p>}
      </header>

      {groups.length > 0 ? (
        <div className="divide-y divide-line border-t border-line">
          {groups.map(({ kind, items }) => {
            const Icon = offeringKinds[kind].icon;
            return (
              <section key={kind} className="px-5 py-4 sm:px-6">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
                  <Icon aria-hidden className={`size-4 ${offeringKinds[kind].tone}`} />
                  {kindHeadings[kind]}
                </h2>
                {kind === "interest" ? (
                  <div className="flex flex-wrap gap-2">
                    {items.map((item) => (
                      <OfferingChip key={item.id} kind="interest" label={item.label} />
                    ))}
                  </div>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {items.map((item) => (
                      <li key={item.id} className="rounded-2xl bg-paper px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-ink">{item.label}</p>
                          {showVisibility && <VisibilityTag visibility={item.visibility} />}
                        </div>
                        {item.note && <p className="mt-0.5 text-sm text-ink-muted">{item.note}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                          {item.categorySlug && item.categorySlug !== "other" && (
                            <CategoryLabel slug={item.categorySlug} />
                          )}
                          {item.serviceArea && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-subtle">
                              <MapPin aria-hidden className="size-3.5" />
                              {item.serviceArea}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <p className="border-t border-line px-6 py-5 text-sm text-ink-muted">
          {person.name.split(" ")[0]} hasn&apos;t added anything they offer yet.
        </p>
      )}

      {footer && <footer className="border-t border-line bg-paper px-5 py-4 sm:px-6">{footer}</footer>}
    </article>
  );
}

const visibilityLabels = {
  community: "Your community",
  external: "Also beyond your community",
  hidden: "Only you",
} as const;

function VisibilityTag({ visibility }: { visibility: keyof typeof visibilityLabels }) {
  return (
    <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-subtle ring-1 ring-line">
      {visibilityLabels[visibility]}
    </span>
  );
}
