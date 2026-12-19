"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/data/viewer";
import { CURRENT_COMMUNITY_COOKIE } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";

/** Switch which community the app is showing. Only to communities you're in. */
export async function switchCommunity(formData: FormData) {
  const id = String(formData.get("communityId") ?? "");
  const viewer = await getViewer();
  if (viewer?.communities.some((c) => c.id === id)) {
    (await cookies()).set(CURRENT_COMMUNITY_COOKIE, id, {
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  redirect("/home");
}

/** Leave the guest demo: end the guest session and go back to the start. */
export async function exitDemo() {
  const supabase = await createClient();
  const viewer = await getViewer();
  if (viewer?.isGuest && process.env.GRPLY_PRIVATE_DEMO === "true") {
    const { error } = await supabase.rpc("delete_guest_demo_communities");
    if (error) {
      console.error("[demo] could not remove private communities:", error.message);
      redirect("/community?error=cleanup");
    }
  }
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("[demo] could not sign out:", error.message);
    redirect("/j/BANYANDEMO?error=signout");
  }
  (await cookies()).delete(CURRENT_COMMUNITY_COOKIE);
  redirect("/");
}

export type DiscoverySettingsState = { status: "idle" } | { status: "saved"; at: number } | { status: "error"; message: string };

/**
 * A community admin decides whether members may be found by other communities
 * that also take part, and whether the community's name shows next to them.
 * Members still choose for themselves. Row-level security lets only admins
 * change it; this checks a row really changed instead of assuming.
 */
export async function saveDiscoverySettings(_prev: DiscoverySettingsState, formData: FormData): Promise<DiscoverySettingsState> {
  const viewer = await getViewer();
  if (!viewer?.current) return { status: "error", message: "Your session has ended. Please sign in again." };
  if (viewer.current.role !== "admin") return { status: "error", message: "Only a community admin can change this." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("communities")
    .update({
      discovery_policy: formData.get("discovery") === "on" ? "opted_in" : "off",
      allow_name_external: formData.get("showName") === "on",
    })
    .eq("id", viewer.current.id)
    .select("id");
  if (error || !data?.length) return { status: "error", message: "We couldn't save that. Please try again." };

  refresh();
  return { status: "saved", at: Date.now() };
}
