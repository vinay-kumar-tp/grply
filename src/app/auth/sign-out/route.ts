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
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(home, { status: 303 });
}
