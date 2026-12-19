"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CURRENT_COMMUNITY_COOKIE } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";

const CODE_PATTERN = /^[A-Z0-9]{6,12}$/;

function readCode(formData: FormData) {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

/** SQL error codes from join_community() → the message key on the invite page. */
const joinErrors: Record<string, string> = {
  GRP01: "invalid",
  GRP02: "demo-only",
  GRP03: "guest-real",
  // Removed by a community admin (Phase 5B): no invite code lets them back in.
  GRP04: "removed",
  GRP05: "approval",
};

async function rememberCommunity(id: string) {
  (await cookies()).set(CURRENT_COMMUNITY_COOKIE, id, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 365,
  });
}

async function joinAndContinue(code: string) {
  const supabase = await createClient();
  const { data: communityId, error } = await supabase.rpc("join_community", { p_code: code });
  if (error || !communityId) redirect(`/j/${code}?error=${joinErrors[error?.code ?? ""] ?? "failed"}`);

  await rememberCommunity(communityId);

  const { data: claims } = await supabase.auth.getClaims();
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", claims?.claims.sub ?? "")
    .maybeSingle();

  redirect(profile?.onboarded_at ? "/home" : "/onboarding");
}

/** A signed-in person joins a real community from its invite. */
export async function joinCommunity(formData: FormData) {
  const code = readCode(formData);
  if (!code) redirect("/community?error=invalid-code");
  await joinAndContinue(code);
}

/**
 * "Try the demo": continue as a temporary guest and join the sample
 * community. A real account is signed out first so the two never mix.
 */
export async function startGuestDemo(formData: FormData) {
  const code = readCode(formData);
  if (!code) redirect("/");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const isGuest = (data?.claims as Record<string, unknown> | undefined)?.is_anonymous === true;
  // "Start over": drop the current guest and begin again as a brand-new one.
  const fresh = formData.get("fresh") === "1";

  if (!isGuest || fresh) {
    if (isGuest && process.env.GRPLY_PRIVATE_DEMO === "true") {
      const { error } = await supabase.rpc("delete_guest_demo_communities");
      if (error) {
        console.error("[demo] could not remove private communities:", error.message);
        redirect(`/j/${code}?error=cleanup`);
      }
    }
    if (data?.claims) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error("[demo] could not sign out:", error.message);
        redirect(`/j/${code}?error=signout`);
      }
    }
    (await cookies()).delete(CURRENT_COMMUNITY_COOKIE);
    const { error } = await supabase.auth.signInAnonymously();
    if (error) redirect(`/j/${code}?error=guest`);
  }

  await joinAndContinue(code);
}
