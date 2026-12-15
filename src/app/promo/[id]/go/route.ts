import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_DEST = /^(https?:\/\/|mailto:|tel:)/i;

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const communityId = request.nextUrl.searchParams.get("c") ?? "";
  const origin = request.nextUrl.origin;

  if (!UUID.test(id) || !UUID.test(communityId)) {
    return NextResponse.redirect(`${origin}/promo/unavailable`, 302);
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) {
    return NextResponse.redirect(`${origin}/sign-in`, 302);
  }

  const { data: destinationUrl, error } = await supabase.rpc("record_promotion_click", {
    p_campaign: id,
    p_community: communityId,
  });

  if (error || typeof destinationUrl !== "string" || !SAFE_DEST.test(destinationUrl)) {
    return NextResponse.redirect(`${origin}/promo/unavailable`, 302);
  }

  return NextResponse.redirect(destinationUrl, 302);
}
