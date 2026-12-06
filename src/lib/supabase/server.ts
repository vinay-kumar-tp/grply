import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { getSupabaseEnv, SupabaseNotConfiguredError } from "./env";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * Reads the signed-in user's session from cookies, so anything that calls it
 * must render inside a <Suspense> boundary (Cache Components).
 */
export async function createClient() {
  const env = getSupabaseEnv();
  if (!env) throw new SupabaseNotConfiguredError();

  const cookieStore = await cookies();
  // Supabase reads the clock while loading the session (token expiry). Tell
  // Next.js this is request-time work, so it never runs during prerendering.
  await io();

  return createServerClient<Database>(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy refreshes the session on every request, so this is safe.
        }
      },
    },
  });
}
