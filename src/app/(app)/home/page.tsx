import type { Metadata } from "next";
import { ArrowRight, ChevronRight, Handshake, HandHeart, Heart, PartyPopper } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { categories, type CategorySlug } from "@/components/domain/category-icon";
import { PersonCard } from "@/components/domain/person-card";
import { RequestCard } from "@/components/domain/request-card";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { SponsoredCard } from "@/components/promotions/sponsored-card";
import { ButtonLink } from "@/components/ui/button";
import { LoadingList, Skeleton } from "@/components/ui/skeleton";
import { countIncoming } from "@/lib/data/connections";
import { getCommunityMembers } from "@/lib/data/people";
import { getEligibleHomePromotions, recordHomePromotionImpression } from "@/lib/data/promotions";
import { getFeed } from "@/lib/data/requests";
import { DEFAULT_FREQUENCY_POLICY, selectHomePromotions } from "@/lib/promotions/matching";
import { matchNeeds } from "@/lib/requests/matching";
import { getViewer } from "@/lib/data/viewer";
import { timeAgo } from "@/lib/format";
import { sharedContext, sharedInterests } from "@/lib/people/context";

export const metadata: Metadata = { title: "Home" };

export default function HomePage({ searchParams }: PageProps<"/home">) {
  return (
    <Suspense
      fallback={
        <>
          <Skeleton className="mb-8 h-9 w-56" />
          <LoadingList />
        </>
      }
    >
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

function greeting() {
  // India Standard Time, so the greeting matches the reader's evening.
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

async function Home({ searchParams }: { searchParams: PageProps<"/home">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;
  if (!viewer.profile.onboarded) redirect("/onboarding");

  const welcome = (await searchParams).welcome === "1";
  const community = viewer.current;
  const [members, latest, open, waiting, promoData] = await Promise.all([
    getCommunityMembers(community, viewer),
    getFeed(community, { limit: 3 }),
    getFeed(community, { status: "open", limit: 50 }),
    countIncoming(viewer.id),
    community.isSample && viewer.isGuest
      ? getEligibleHomePromotions(community.id)
      : Promise.resolve({
          promotions: [],
          impressionsToday: 0,
          policy: DEFAULT_FREQUENCY_POLICY,
        }),
  ]);
  const me = members.find((m) => m.id === viewer.id);
  const myHelp = (me?.offerings ?? []).filter((o) => o.kind !== "interest");
  // Open requests that fit something you offer (by words, then by topic).
  const needs = matchNeeds(
    viewer.id,
    myHelp.map((o) => ({ label: o.label, kind: o.kind, categorySlug: o.categorySlug })),
    open.map((item) => ({ ...item, authorId: item.author?.id ?? null })),
  );
  const others = members.filter((m) => m.id !== viewer.id);
  const myInterests = (me?.offerings ?? []).filter((o) => o.kind === "interest").map((o) => o.label);
  const firstName = viewer.profile.name.split(" ")[0];

  const likeMinded = others
    .map((person) => ({
      person,
      shared: sharedInterests(myInterests, person.offerings.filter((o) => o.kind === "interest").map((o) => o.label)),
    }))
    .filter((entry) => entry.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length)
    .slice(0, 4);

  // What the community offers, by category (services, skills, things to sell or lend).
  const byCategory = new Map<CategorySlug, Set<string>>();
  for (const person of others) {
    for (const offering of person.offerings) {
      if (offering.kind === "interest" || !offering.categorySlug) continue;
      const set = byCategory.get(offering.categorySlug) ?? new Set();
      set.add(person.id);
      byCategory.set(offering.categorySlug, set);
    }
  }
  // Top six specific categories; "Other" says nothing useful at a glance.
  const offered = [...byCategory.entries()]
    .filter(([slug]) => slug !== "other")
    .map(([slug, people]) => ({ slug, count: people.size }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const organicCount = needs.length + likeMinded.length + offered.length + latest.length;
  const shownPromotions = selectHomePromotions(
    promoData.promotions,
    organicCount,
    promoData.impressionsToday,
    promoData.policy,
  );
  if (shownPromotions.length > 0) {
    await Promise.all(
      shownPromotions.map((promo) => recordHomePromotionImpression(promo.campaignId, community.id)),
    );
  }

  return (
    <div className="flex flex-col gap-10">
      {welcome && (
        <section className="animate-fade-up flex gap-4 rounded-3xl bg-primary-600 p-5 text-white shadow-lift sm:p-6">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15">
            <PartyPopper aria-hidden className="size-6" />
          </span>
          <div>
            <h2 className="text-lg font-bold">You&apos;re in, {firstName}!</h2>
            <p className="mt-1 text-[15px] text-white/85">
              Your profile is live in {community.name}. Here&apos;s who you might like to meet.
            </p>
          </div>
        </section>
      )}

      <header>
        <p className="text-sm font-semibold text-primary-700">{community.name}</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">
          {others.length} {others.length === 1 ? "neighbour is" : "neighbours are"} on GRPLY
          {community.isSample && " (sample)"}.
        </p>
      </header>

      {waiting > 0 && (
        <Link
          href="/me/connections"
          className="-mt-4 flex items-center gap-4 rounded-2xl border border-primary-200 bg-primary-50 p-4 transition-colors hover:bg-primary-100"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-primary-600">
            <Handshake aria-hidden className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-primary-900">
              {waiting === 1 ? "A neighbour wants to connect" : `${waiting} neighbours want to connect`}
            </span>
            <span className="block text-sm text-primary-800">See their note, then accept or decline.</span>
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0 text-primary-700" />
        </Link>
      )}

      <section aria-labelledby="needs">
        <div className="mb-4">
          <h2 id="needs" className="text-lg font-bold">
            Neighbours who need what you offer
          </h2>
          <p className="text-sm text-ink-muted">Open requests that fit something on your profile.</p>
        </div>
        {needs.length > 0 ? (
          <div className="flex flex-col gap-3">
            {needs.map(({ request: item, offering, reason }) => (
              <div key={item.id} className="flex flex-col gap-1.5">
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-800">
                  <HandHeart aria-hidden className="size-4 text-primary-600" />
                  {reason === "words" ? `Matches what you offer: ${offering}` : `In a topic you help with (${offering})`}
                </p>
                <RequestCard
                  href={`/r/${item.id}`}
                  title={item.title}
                  excerpt={item.body ?? undefined}
                  category={item.categorySlug}
                  status={item.status}
                  author={{ name: item.author?.name ?? "Former member", avatarUrl: item.author?.avatarUrl }}
                  postedAgo={timeAgo(item.createdAt)}
                  edited={item.edited}
                  replyCount={item.replyCount}
                  helpfulCount={item.helpfulCount}
                  isSample={community.isSample && item.author?.id !== viewer.id}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-4 rounded-2xl border border-dashed border-line-strong p-5">
            <HandHeart aria-hidden className="size-6 shrink-0 text-primary-600" />
            <p className="flex-1 text-[15px] text-ink-muted">
              {myHelp.length === 0
                ? "Add what you can help with, and we'll show neighbours who need it."
                : "Nobody here needs what you offer right now. Matching requests will show up here as they're posted."}
            </p>
            {myHelp.length === 0 && (
              <ButtonLink href="/me/edit" variant="soft" size="sm">
                Add skills
              </ButtonLink>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="like-minded">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="like-minded" className="text-lg font-bold">
              Neighbours who share your interests
            </h2>
            <p className="text-sm text-ink-muted">Based on the interests you both added.</p>
          </div>
        </div>
        {likeMinded.length > 0 ? (
          <div className="flex flex-col gap-3">
            {likeMinded.map(({ person, shared }) => (
              <PersonCard
                key={person.id}
                href={`/p/${person.id}`}
                name={person.name}
                avatarUrl={person.avatarUrl}
                headline={person.headline ?? undefined}
                isSample={person.isSample}
                offerings={person.offerings
                  .filter((o) => o.kind !== "interest")
                  .slice(0, 2)
                  .map((o) => ({ kind: o.kind, label: o.label }))}
                context={sharedContext({
                  sharedCommunities: [],
                  viewerInterests: myInterests,
                  memberInterests: shared,
                })}
              />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-4 rounded-2xl border border-dashed border-line-strong p-5">
            <Heart aria-hidden className="size-6 shrink-0 text-rose-500" />
            <p className="flex-1 text-[15px] text-ink-muted">
              {myInterests.length === 0
                ? "Add a few interests and we'll show neighbours who share them."
                : "Nobody here shares your interests yet. As more neighbours join, they'll show up here."}
            </p>
            {myInterests.length === 0 && (
              <ButtonLink href="/me/edit" variant="soft" size="sm">
                Add interests
              </ButtonLink>
            )}
          </div>
        )}
      </section>

      {offered.length > 0 && (
        <section aria-labelledby="offered">
          <h2 id="offered" className="text-lg font-bold">
            What neighbours here can help with
          </h2>
          <p className="mb-4 text-sm text-ink-muted">Skills, services and things neighbours offer.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {offered.map(({ slug, count }) => {
              const { label, icon: Icon } = categories[slug];
              return (
                <Link
                  key={slug}
                  href={`/community/members?offer=${slug}`}
                  className="group flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-soft"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-primary-50 text-primary-600">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold leading-snug text-ink">{label}</span>
                    <span className="text-sm text-ink-muted">
                      {count} {count === 1 ? "neighbour" : "neighbours"}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
          <Link
            href="/community/members"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 hover:underline"
          >
            See everyone in {community.name}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </section>
      )}

      <section aria-labelledby="latest">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="latest" className="text-lg font-bold">
              Latest in {community.name}
            </h2>
            <p className="text-sm text-ink-muted">What neighbours are asking, and what helped.</p>
          </div>
        </div>
        {latest.length > 0 ? (
          <div className="flex flex-col gap-3">
            {latest.map((item) => (
              <RequestCard
                key={item.id}
                href={`/r/${item.id}`}
                title={item.title}
                excerpt={item.body ?? undefined}
                category={item.categorySlug}
                status={item.status}
                author={{ name: item.author?.name ?? "Former member", avatarUrl: item.author?.avatarUrl }}
                postedAgo={timeAgo(item.createdAt)}
                edited={item.edited}
                replyCount={item.replyCount}
                helpfulCount={item.helpfulCount}
                solvedBy={item.solvedBy}
                isSample={community.isSample && item.author?.id !== viewer.id}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-5 text-[15px] text-ink-muted">
            Nobody has asked anything here yet.
          </p>
        )}
        <Link
          href="/community"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 hover:underline"
        >
          See all requests
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </section>

      {shownPromotions.map((promo) => (
        <SponsoredCard
          key={promo.campaignId}
          campaignId={promo.campaignId}
          communityId={community.id}
          businessName={promo.businessName}
          businessLogoUrl={promo.businessLogoUrl}
          headline={promo.headline}
          description={promo.description}
          creativeUrl={promo.creativeUrl}
          promotedItem={promo.promotedItem}
          categoryLabel={promo.categoryLabel}
          offerText={promo.offerText}
          serviceArea={promo.serviceArea}
          destinationType={promo.destinationType}
          destinationUrl={promo.destinationUrl}
          matchReason={promo.matchReason}
          isSample={promo.isSample}
        />
      ))}
    </div>
  );
}
