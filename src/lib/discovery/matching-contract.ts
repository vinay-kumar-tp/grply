export type CommunityNetworkFamiliarity = "some" | "strong" | null;

export function parseDiscoveryMatchAvailability(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new Error("Discovery match availability returned an invalid response.");
  }
  return value;
}

export function parseCommunityNetworkFamiliarity(value: unknown): CommunityNetworkFamiliarity {
  if (value === null || value === "some" || value === "strong") return value;
  throw new Error("Network Familiarity returned an invalid response.");
}
