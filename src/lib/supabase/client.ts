import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { getSupabaseEnv, SupabaseNotConfiguredError } from "./env";

/** Supabase client for Client Components. Uses the publishable key only. */
export function createClient() {
  const env = getSupabaseEnv();
  if (!env) throw new SupabaseNotConfiguredError();
  return createBrowserClient<Database>(env.url, env.key);
}
