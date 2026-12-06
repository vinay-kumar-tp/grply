import { MapPin, Users } from "lucide-react";
import { SampleBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const kindLabels: Record<string, string> = {
  residential: "Residential society",
  interest: "Interest group",
  marketplace: "Buy & sell community",
  professional: "Professional network",
};

export function CommunityHeader({
  name,
  description,
  locality,
  city,
  kind,
  isSample,
  memberCount,
  size = "lg",
}: {
  name: string;
  description?: string | null;
  locality?: string | null;
  city?: string | null;
  kind: string;
  isSample: boolean;
  memberCount?: number;
  size?: "md" | "lg";
}) {
  const place = [locality, city].filter(Boolean).join(", ");
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-primary-700">
          {kindLabels[kind] ?? "Community"}
        </span>
        {isSample && <SampleBadge />}
      </div>
      <h1 className={cn("mt-1.5 font-extrabold tracking-tight", size === "lg" ? "text-3xl md:text-4xl" : "text-2xl")}>
        {name}
      </h1>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
        {place && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden className="size-4" />
            {place}
          </span>
        )}
        {memberCount !== undefined && (
          <span className="inline-flex items-center gap-1.5">
            <Users aria-hidden className="size-4" />
            {memberCount} {memberCount === 1 ? "member" : "members"}
          </span>
        )}
      </div>
      {description && <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-muted">{description}</p>}
    </div>
  );
}
