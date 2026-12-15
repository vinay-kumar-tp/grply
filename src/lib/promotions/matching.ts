export type FrequencyPolicy = {
  maxImpressionsPerDay: number;
  maxCampaignImpressionsPerDay: number;
  minOrganicGap: number;
  maxPerVisit: number;
};

export const DEFAULT_FREQUENCY_POLICY: FrequencyPolicy = {
  maxImpressionsPerDay: 2,
  maxCampaignImpressionsPerDay: 1,
  minOrganicGap: 5,
  maxPerVisit: 1,
};

/**
 * Selects how many promotions can be placed in the Home feed given the
 * number of organic items shown and the configured frequency policy.
 * - Normal Home visit: prefer at most 1 promotion.
 * - Requires at least `minOrganicGap` organic items before/between promotions.
 * - Never exceeds remaining daily impressions.
 */
export function selectHomePromotions<T>(
  eligible: T[],
  organicItemCount: number,
  impressionsToday: number,
  policy: FrequencyPolicy = DEFAULT_FREQUENCY_POLICY,
): T[] {
  if (eligible.length === 0) return [];
  if (impressionsToday >= policy.maxImpressionsPerDay) return [];
  if (organicItemCount < policy.minOrganicGap) return [];
  const remaining = policy.maxImpressionsPerDay - impressionsToday;
  const count = Math.min(eligible.length, policy.maxPerVisit, remaining);
  return eligible.slice(0, Math.max(0, count));
}
