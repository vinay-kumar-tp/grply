import { ChevronDown, FlaskConical, LogOut } from "lucide-react";
import { exitDemo, switchCommunity } from "@/app/actions/community";
import { getViewer } from "@/lib/data/viewer";

/**
 * Session-dependent bits of the shell, streamed in behind <Suspense>:
 * the guest-demo banner and the current community (with a switcher when the
 * person belongs to more than one).
 */
export async function GuestBanner() {
  const viewer = await getViewer();
  if (!viewer?.isGuest) return null;

  return (
    <div className="border-b border-marigold-200 bg-marigold-50">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-2.5 md:px-8">
        <FlaskConical aria-hidden className="size-5 shrink-0 text-marigold-700" />
        <p className="min-w-0 flex-1 text-sm text-marigold-800">
          <span className="font-semibold">You&apos;re exploring a demo.</span> Everyone here is a sample
          neighbour. Nothing you add is shown to anyone else.
          {viewer.communities.some((c) => c.isSample && c.role === "admin") && " Exiting deletes your private demo communities."}
        </p>
        <form action={exitDemo}>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-marigold-800 hover:bg-marigold-100"
          >
            <LogOut aria-hidden className="size-4" />
            Exit
          </button>
        </form>
      </div>
    </div>
  );
}

export async function CommunitySwitcher({ align = "right" }: { align?: "left" | "right" }) {
  const viewer = await getViewer();
  const current = viewer?.current;
  if (!viewer || !current) return null;

  const others = viewer.communities.filter((c) => c.id !== current.id);

  if (others.length === 0) {
    return <p className="truncate text-sm font-semibold text-ink-muted">{current.name}</p>;
  }

  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-ink-muted hover:bg-sunken [&::-webkit-details-marker]:hidden">
        <span className="max-w-[12rem] truncate">{current.name}</span>
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div
        className={`absolute z-50 mt-2 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-soft ${align === "right" ? "right-0" : "left-0"}`}
      >
        <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">Switch community</p>
        {others.map((community) => (
          <form key={community.id} action={switchCommunity}>
            <input type="hidden" name="communityId" value={community.id} />
            <button
              type="submit"
              className="w-full truncate rounded-xl px-3 py-2.5 text-left text-[15px] font-medium hover:bg-sunken"
            >
              {community.name}
            </button>
          </form>
        ))}
      </div>
    </details>
  );
}
