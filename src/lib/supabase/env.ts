/**
 * Public Supabase settings. Both values are safe to ship to the browser:
 * the publishable (anon) key only carries the permissions that row-level
 * security allows. The service-role key must never be used in this app.
 */
export type SupabaseEnv = { url: string; key: string };

export function getSupabaseEnv(): SupabaseEnv | null {
  // Direct property access so Next.js can inline these at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured() {
  return getSupabaseEnv() !== null;
}

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Supabase is not configured. Copy .env.example to .env.local and add your project URL and publishable key.",
    );
    this.name = "SupabaseNotConfiguredError";
  }
}
