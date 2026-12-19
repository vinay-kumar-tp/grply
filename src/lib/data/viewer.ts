import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { CURRENT_COMMUNITY_COOKIE } from "@/lib/demo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type ViewerCommunity = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  locality: string | null;
  city: string;
  kind: string;
  inviteCode: string;
  isSample: boolean;
  discoveryPolicy: "off" | "opted_in";
  /** Whether the community's name may appear next to its members in other communities. */
  allowNameExternal: boolean;
  role: "admin" | "member";
  discoverable: boolean;
  previewInCommunitySearch: boolean;
};

export type Viewer = {
  id: string;
  email: string | null;
  isGuest: boolean;
  provider: string | null;
  profile: {
    name: string;
    avatarUrl: string | null;
    headline: string | null;
    bio: string | null;
    locality: string | null;
    onboarded: boolean;
    /** Shown when neighbours search for people (profiles.discoverable). */
    discoverable: boolean;
  };
  communities: ViewerCommunity[];
  /** The community the person is looking at right now. */
  current: ViewerCommunity | null;
};

/**
 * Everything about the signed-in person that most screens need, read once per
 * request. Reads cookies, so callers render inside <Suspense>.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, avatar_url, headline, bio, locality, onboarded_at, discoverable")
      .eq("id", claims.sub)
      .maybeSingle(),
    supabase
      .from("memberships")
      .select(
        "role, discoverable_externally, preview_in_community_search, joined_at, communities(id, slug, name, description, locality, city, kind, invite_code, is_sample, discovery_policy, allow_name_external)",
      )
      .eq("user_id", claims.sub)
      .order("joined_at"),
  ]);

  if (!profile) return null;

  const communities: ViewerCommunity[] = (memberships ?? []).flatMap((m) =>
    m.communities
      ? [
          {
            id: m.communities.id,
            slug: m.communities.slug,
            name: m.communities.name,
            description: m.communities.description,
            locality: m.communities.locality,
            city: m.communities.city,
            kind: m.communities.kind,
            inviteCode: m.communities.invite_code,
            isSample: m.communities.is_sample,
            discoveryPolicy: m.communities.discovery_policy,
            allowNameExternal: m.communities.allow_name_external,
            role: m.role,
            discoverable: m.discoverable_externally,
            previewInCommunitySearch: m.preview_in_community_search,
          },
        ]
      : [],
  );

  const preferred = (await cookies()).get(CURRENT_COMMUNITY_COOKIE)?.value;
  const current = communities.find((c) => c.id === preferred) ?? communities.at(-1) ?? null;
  const appMeta = (claims.app_metadata ?? {}) as Record<string, unknown>;

  return {
    id: claims.sub,
    email: typeof claims.email === "string" && claims.email ? claims.email : null,
    isGuest: (claims as Record<string, unknown>).is_anonymous === true,
    provider: typeof appMeta.provider === "string" ? appMeta.provider : null,
    profile: {
      name: profile.display_name,
      avatarUrl: profile.avatar_url,
      headline: profile.headline,
      bio: profile.bio,
      locality: profile.locality,
      onboarded: profile.onboarded_at !== null,
      discoverable: profile.discoverable,
    },
    communities,
    current,
  };
});
