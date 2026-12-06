"use server";

import { cookies } from "next/headers";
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
  await supabase.auth.signOut();
  (await cookies()).delete(CURRENT_COMMUNITY_COOKIE);
  redirect("/");
}
