import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { CommunityBadge, ContextChip, SampleBadge, type ContextType } from "@/components/ui/badge";
import { OfferingChip, type OfferingKind } from "@/components/ui/chip";
import { cn } from "@/lib/utils";

export type PersonCardProps = {
  name: string;
  avatarUrl?: string | null;
  headline?: string;
  offerings: { kind: OfferingKind; label: string; highlighted?: boolean }[];
  context?: { type: ContextType; label: string }[];
  community?: string;
  isSample?: boolean;
  href?: string;
};

export function PersonCard({
  name,
  avatarUrl,
  headline,
  offerings,
  context = [],
  community,
  isSample = false,
  href,
}: PersonCardProps) {
  const body = (
    <>
      <Avatar name={name} src={avatarUrl} size="lg" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="truncate text-[17px] font-bold text-ink">{name}</h3>
          {isSample && <SampleBadge />}
        </div>
        {headline && <p className="mt-0.5 text-sm text-ink-muted">{headline}</p>}

        {offerings.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Offers">
            {offerings.map((offering) => (
              <li key={`${offering.kind}-${offering.label}`} className="max-w-full">
                <OfferingChip {...offering} />
              </li>
            ))}
          </ul>
        )}

        {(context.length > 0 || community) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {context.map((item) => (
              <ContextChip key={item.label} type={item.type}>
                {item.label}
              </ContextChip>
            ))}
            {community && <CommunityBadge name={community} />}
          </div>
        )}
      </div>
    </>
  );

  const frame = "flex gap-4 rounded-2xl border border-line bg-surface p-4";

  if (!href) return <article className={frame}>{body}</article>;

  return (
    <Link
      href={href}
      className={cn(
        frame,
        "transition-[border-color,box-shadow,transform] duration-150 hover:border-line-strong hover:shadow-soft active:scale-[0.995]",
      )}
    >
      {body}
    </Link>
  );
}
