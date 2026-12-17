import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getSampleCommunityDirectory() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sample_community_directory");
  if (error) throw new Error(`Could not load sample communities: ${error.message}`);
  return data ?? [];
}
