import "server-only";
import { groupPulse, type PulseItem, type PulseSection, type PulseWindow } from "@/lib/pulse/pulse";
import { createClient } from "@/lib/supabase/server";

/**
 * The Demand Pulse for one community the viewer belongs to. Everything is
 * decided by demand_pulse() in the database: membership, the window, the
 * five-different-neighbours threshold and banded counts. Only aggregates
 * come back; never a request, a name or a link.
 */
export async function getPulse(communityId: string, days: PulseWindow): Promise<Record<PulseSection, PulseItem[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("demand_pulse", { p_community: communityId, p_days: days });
  if (error) throw new Error(`Demand Pulse failed: ${error.message}`);
  return groupPulse(data ?? []);
}
