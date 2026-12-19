import type { Metadata } from "next";
import { Trash2, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { clearRoster, removeRosterEntry } from "@/app/actions/membership";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { AddRosterEntryForm, RosterUpload } from "@/components/community/roster-forms";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Member list" };

export default function RosterPage({ searchParams }: PageProps<"/community/roster">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <Roster searchParams={searchParams} />
    </Suspense>
  );
}

async function Roster({ searchParams }: { searchParams: PageProps<"/community/roster">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;
  const community = viewer.current;
  if (community.role !== "admin" || community.isSample) {
    return (
      <EmptyState icon={Users} title="Admins only">
        <p>Only a community admin can manage the member list.</p>
      </EmptyState>
    );
  }

  const raw = (await searchParams).q;
  const search = (typeof raw === "string" ? raw : "").slice(0, 60);
  const supabase = await createClient();
  const [{ data: summary }, { data: entries }] = await Promise.all([
    supabase.rpc("community_roster_summary", { p_community: community.id }),
    supabase.rpc("list_community_roster", { p_community: community.id, p_search: search || undefined }),
  ]);
  const total = summary?.[0]?.entry_count ?? 0;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Member list"
        description={`Your own list of ${community.name} members. When someone asks to join, GRPLY checks their number against it.`}
        className="mb-0"
      />

      <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-bold">Upload from Excel or CSV</h2>
        <p className="mb-4 mt-1 text-sm text-ink-muted">
          Reading happens in your browser. Only names and mobile numbers are saved, visible to admins of this community and
          never shown to members.
        </p>
        <RosterUpload />
      </section>

      <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold">Add one person</h2>
        <AddRosterEntryForm />
      </section>

      <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{total.toLocaleString("en-IN")} on your list</h2>
          {total > 0 && (
            <form action={clearRoster}>
              <Button type="submit" variant="ghost" size="sm" icon={<Trash2 aria-hidden className="size-4" />}>
                Clear all
              </Button>
            </form>
          )}
        </div>
        {total > 0 && (
          <form className="mt-3" role="search">
            <input
              name="q"
              defaultValue={search}
              placeholder="Search by name or number"
              aria-label="Search the member list"
              className="h-11 w-full rounded-xl border border-line-strong bg-surface px-4 text-base focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
            />
          </form>
        )}
        {(entries ?? []).length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">{total === 0 ? "No one yet. Upload a file or add people one by one." : "No matches."}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {(entries ?? []).map((e) => (
              <li key={e.entry_id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{e.full_name}</p>
                  <p className="text-sm text-ink-muted">{e.phone}</p>
                </div>
                {e.is_member && <span className="rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success-700">Joined</span>}
                <form action={removeRosterEntry}>
                  <input type="hidden" name="entryId" value={e.entry_id} />
                  <Button type="submit" variant="ghost" size="sm" aria-label={`Remove ${e.full_name}`}>
                    <Trash2 aria-hidden className="size-4" />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {total > 200 && <p className="mt-3 text-xs text-ink-muted">Showing the first 200. Use search to find others.</p>}
      </section>

      <p className="text-sm text-ink-muted">
        <Link href="/community/requests" className="font-semibold text-primary-700 hover:underline">
          Back to join requests
        </Link>
      </p>
    </div>
  );
}
