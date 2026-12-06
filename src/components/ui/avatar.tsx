import Image from "next/image";
import { cn, initials } from "@/lib/utils";

const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-base",
  xl: "size-20 text-xl",
} as const;

const pixels = { sm: 32, md: 40, lg: 56, xl: 80 } as const;

// Soft, readable tints. Chosen from the name so a person keeps their colour.
const tints = [
  "bg-primary-100 text-primary-800",
  "bg-marigold-100 text-marigold-800",
  "bg-sky-100 text-sky-900",
  "bg-rose-100 text-rose-900",
  "bg-violet-100 text-violet-900",
  "bg-lime-100 text-lime-900",
];

function tintFor(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return tints[hash % tints.length];
}

/**
 * Photo URLs come from user-editable data, so only render ones from hosts
 * next.config.ts allows (Google sign-in photos, Supabase Storage). Anything
 * else falls back to initials instead of breaking the page.
 */
function isAllowedPhoto(src: string) {
  try {
    const { protocol, hostname } = new URL(src);
    return (
      protocol === "https:" &&
      (hostname === "lh3.googleusercontent.com" || hostname.endsWith(".supabase.co"))
    );
  } catch {
    return false;
  }
}

type AvatarProps = {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
};

export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  const base = cn(
    "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-display font-bold ring-2 ring-surface",
    sizes[size],
    className,
  );

  if (src && isAllowedPhoto(src)) {
    return (
      <span className={base}>
        <Image src={src} alt="" width={pixels[size]} height={pixels[size]} className="size-full object-cover" />
      </span>
    );
  }

  return (
    <span className={cn(base, tintFor(name))} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
