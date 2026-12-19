import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  parseCommunityNetworkFamiliarity,
  parseDiscoveryMatchAvailability,
  type CommunityNetworkFamiliarity,
} from "@/lib/discovery/matching-contract";
import { parseDiscoveryUnlockState } from "@/lib/discovery/unlock-contract";
import type {
  AdminDiscoveryRequest,
  DiscoveryCategory,
  DiscoveryCommunityPreview,
  DiscoveryDestination,
  DiscoveryRequest,
  DiscoveryUnlockQuote,
  UnlockedDiscoveryProfile,
} from "@/lib/discovery/types";

export async function searchDiscoveryCommunities(sourceCommunityId: string, query: string): Promise<DiscoveryCommunityPreview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_discovery_communities", {
    p_source: sourceCommunityId,
    p_query: query,
  });
  if (error) throw new Error(`Could not search community previews: ${error.message}`);
  return data ?? [];
}

export async function getDiscoveryDestinations(sourceCommunityId: string): Promise<DiscoveryDestination[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_discovery_destination_communities", {
    p_source: sourceCommunityId,
  });
  if (error) throw new Error(`Could not load discovery communities: ${error.message}`);
  return data ?? [];
}

export async function getMyDiscoveryRequests(): Promise<DiscoveryRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_community_discovery_requests");
  if (error) throw new Error(`Could not load your discovery requests: ${error.message}`);
  return data ?? [];
}

export async function getAdminDiscoveryRequests(communityId: string): Promise<AdminDiscoveryRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_community_discovery_requests", {
    p_destination: communityId,
  });
  if (error) throw new Error(`Could not load discovery requests: ${error.message}`);
  return data ?? [];
}

export async function getDiscoveryCategories(): Promise<DiscoveryCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").select("slug, label").order("sort_order");
  if (error) throw new Error(`Could not load discovery categories: ${error.message}`);
  return data ?? [];
}

export async function getDiscoveryMatchAvailability(requestId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("discovery_match_available", {
    p_request: requestId,
  });
  if (error) throw new Error(`Could not check discovery match availability: ${error.message}`);
  return parseDiscoveryMatchAvailability(data);
}

export async function getCommunityNetworkFamiliarity(
  requestId: string,
): Promise<CommunityNetworkFamiliarity> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("community_network_familiarity", {
    p_request: requestId,
  });
  if (error) throw new Error(`Could not load Network Familiarity: ${error.message}`);
  return parseCommunityNetworkFamiliarity(data);
}

export async function getDiscoveryUnlockQuote(requestId: string): Promise<DiscoveryUnlockQuote> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_discovery_unlock_quote", {
    p_request: requestId,
  });
  if (error) throw new Error(`Could not load discovery unlock details: ${error.message}`);
  const quote = data?.[0];
  if (!quote) throw new Error("Discovery unlock returned no quote.");
  return { ...quote, state: parseDiscoveryUnlockState(quote.state) };
}

export async function getUnlockedDiscoveryProfiles(requestId: string): Promise<UnlockedDiscoveryProfile[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_unlocked_discovery_profiles", {
    p_request: requestId,
  });
  if (error) throw new Error(`Could not load unlocked discovery profiles: ${error.message}`);
  return data ?? [];
}
