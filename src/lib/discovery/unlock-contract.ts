import type { DiscoveryUnlockState } from "@/lib/discovery/types";

function isDiscoveryUnlockState(value: string): value is DiscoveryUnlockState {
  switch (value) {
    case "available":
    case "demo_only":
    case "entitlement_expired":
    case "grant_unavailable":
    case "insufficient_credits":
    case "no_longer_available":
    case "no_matches":
    case "unlocked":
      return true;
    default:
      return false;
  }
}

export function parseDiscoveryUnlockState(value: unknown): DiscoveryUnlockState {
  if (typeof value !== "string" || !isDiscoveryUnlockState(value)) {
    throw new Error("Discovery unlock returned an invalid state.");
  }
  return value;
}
