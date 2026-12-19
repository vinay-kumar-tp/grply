import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * POST only, so a link or prefetch can never sign someone out, and only from
 * our own pages, so another website can't sign people out by posting here.
 */
export async function POST(request: NextRequest) {
  const home = new URL("/", request.nextUrl.origin);
  const from = request.headers.get("origin");
  if (from && from !== request.nextUrl.origin) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    if (process.env.GRPLY_PRIVATE_DEMO === "true") {
      const { data } = await supabase.auth.getClaims();
      if (data?.claims?.is_anonymous === true) {
        const { error } = await supabase.rpc("delete_guest_demo_communities");
        if (error) {
          console.error("[demo] could not remove private communities:", error.message);
          return new NextResponse("Unable to remove your private demo communities. Please try again.", { status: 500 });
        }
      }
    }
    const { error } = await supabase.auth.signOut();
    if (error) return new NextResponse("Unable to sign out. Please try again.", { status: 500 });
  }
  return NextResponse.redirect(home, { status: 303 });
}
