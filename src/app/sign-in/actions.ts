"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type EmailLinkState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string; email?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Where Supabase should send people back to after they sign in. */
async function callbackUrl(next: string) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  let origin = configured?.replace(/\/$/, "");
  if (!origin) {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "http";
    origin = `${proto}://${host}`;
  }
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  if (!isSupabaseConfigured()) redirect("/sign-in?error=not-configured");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl(next) },
  });

  if (error || !data.url) redirect(`/sign-in?error=google&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

export async function sendEmailLink(_prev: EmailLinkState, formData: FormData): Promise<EmailLinkState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const next = safeNextPath(formData.get("next"));

  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", message: "Enter a valid email address, like asha@gmail.com.", email };
  }
  if (!isSupabaseConfigured()) {
    return { status: "error", message: "Sign-in isn't connected yet. Please try again later.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: await callbackUrl(next), shouldCreateUser: true },
  });

  if (error) {
    const rateLimited = error.status === 429;
    return {
      status: "error",
      email,
      message: rateLimited
        ? "Too many links requested. Please wait before requesting another."
        : "We couldn't send the link. Please check the address and try again.",
    };
  }

  return { status: "sent", email };
}
