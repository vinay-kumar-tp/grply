import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv, SupabaseNotConfiguredError } from "./env";

/** Supabase client for Client Components. Uses the publishable key only. */
export function createClient() {
  const env = getSupabaseEnv();
  if (!env) throw new SupabaseNotConfiguredError();
  return createBrowserClient(env.url, env.key);
}
