import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type CurrentUser = {
  id: string;
  email: string | null;
  name: string;
  avatarUrl: string | null;
  provider: string | null;
};

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

/**
 * The signed-in user, or null. Verifies the session token (getClaims) rather
 * than trusting cookie contents. Reads cookies, so call it inside <Suspense>.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;

  const claims = data.claims;
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const appMeta = (claims.app_metadata ?? {}) as Record<string, unknown>;
  const email = text(claims.email);

  return {
    id: claims.sub,
    email,
    name: text(meta.full_name) ?? text(meta.name) ?? email?.split("@")[0] ?? "Neighbour",
    avatarUrl: text(meta.avatar_url) ?? text(meta.picture),
    provider: text(appMeta.provider),
  };
}
