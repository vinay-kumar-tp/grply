import type { Database } from "@/lib/supabase/database.types";
import type { ConnectionState } from "@/lib/connections/rules";

export type DiscoveryRequestStatus = Database["public"]["Enums"]["discovery_request_status"];
export type DiscoveryDestination = Database["public"]["Functions"]["list_discovery_destination_communities"]["Returns"][number];
export type DiscoveryCommunityPreview = Database["public"]["Functions"]["search_discovery_communities"]["Returns"][number];
export type DiscoveryRequest = Database["public"]["Functions"]["my_community_discovery_requests"]["Returns"][number];
export type AdminDiscoveryRequest = Database["public"]["Functions"]["list_community_discovery_requests"]["Returns"][number];
export type DiscoveryCategory = Pick<Database["public"]["Tables"]["categories"]["Row"], "slug" | "label">;
export type DiscoveryUnlockState =
  | "available"
  | "demo_only"
  | "entitlement_expired"
  | "grant_unavailable"
  | "insufficient_credits"
  | "no_longer_available"
  | "no_matches"
  | "unlocked";
export type DiscoveryUnlockQuote = Omit<
  Database["public"]["Functions"]["get_discovery_unlock_quote"]["Returns"][number],
  "state"
> & { state: DiscoveryUnlockState };
export type UnlockedDiscoveryProfile =
  Database["public"]["Functions"]["get_unlocked_discovery_profiles"]["Returns"][number];
export type DiscoveryUnlockPanelData = {
  quote: DiscoveryUnlockQuote | null;
  profiles: UnlockedDiscoveryProfile[];
  connectionStates: Record<string, ConnectionState>;
  loadError: boolean;
};
