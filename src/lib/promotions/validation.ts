export type ReviewLevel = "standard" | "regulated" | "prohibited";

export type BusinessCategoryInfo = {
  slug: string;
  label: string;
  reviewLevel: ReviewLevel;
  policyNote: string | null;
};

export const DEFAULT_BUSINESS_CATEGORIES: BusinessCategoryInfo[] = [
  { slug: "education", label: "Education", reviewLevel: "standard", policyNote: null },
  { slug: "food-beverages", label: "Food and beverages", reviewLevel: "standard", policyNote: null },
  { slug: "fashion-retail", label: "Fashion and retail", reviewLevel: "standard", policyNote: null },
  { slug: "home-services", label: "Home services", reviewLevel: "standard", policyNote: null },
  {
    slug: "healthcare",
    label: "Healthcare",
    reviewLevel: "regulated",
    policyNote:
      "Healthcare, clinics, and medicines require additional community admin review. Admin approval is not medical or regulatory certification.",
  },
  { slug: "technology", label: "Technology", reviewLevel: "standard", policyNote: null },
  { slug: "real-estate", label: "Real estate", reviewLevel: "standard", policyNote: null },
  { slug: "fitness-sports", label: "Fitness and sports", reviewLevel: "standard", policyNote: null },
  {
    slug: "financial-services",
    label: "Financial services",
    reviewLevel: "regulated",
    policyNote:
      "Financial, insurance, and investment services require additional community admin review. Admin approval is not financial or regulatory certification.",
  },
  { slug: "professional-services", label: "Professional services", reviewLevel: "standard", policyNote: null },
  { slug: "travel-hospitality", label: "Travel and hospitality", reviewLevel: "standard", policyNote: null },
  { slug: "automotive", label: "Automotive", reviewLevel: "standard", policyNote: null },
  { slug: "other", label: "Other", reviewLevel: "standard", policyNote: null },
];

export const DEFAULT_AUDIENCE_SEGMENTS = [
  { slug: "residents", label: "Residents" },
  { slug: "parents", label: "Parents" },
  { slug: "students", label: "Students" },
  { slug: "professionals", label: "Professionals" },
  { slug: "entrepreneurs", label: "Entrepreneurs" },
  { slug: "technology-enthusiasts", label: "Technology enthusiasts" },
  { slug: "fitness-enthusiasts", label: "Fitness enthusiasts" },
] as const;

export const CAMPAIGN_STATUSES = [
  "draft",
  "submitted",
  "approved",
  "rejected",
  "active",
  "paused",
  "completed",
  "revoked",
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const APPROVAL_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "changes_requested",
  "paused",
  "revoked",
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const DESTINATION_TYPES = ["website", "product_page", "enquiry"] as const;
export type DestinationType = (typeof DESTINATION_TYPES)[number];

export const PROMO_LIMITS = {
  businessName: 80,
  businessDescription: 600,
  productsServices: 300,
  location: 100,
  subcategory: 60,
  internalName: 80,
  headline: 100,
  campaignDescription: 500,
  promotedItem: 120,
  serviceArea: 80,
  offerText: 100,
  reason: 300,
  url: 500,
} as const;

const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i;

export function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function isValidImageUrl(value: string): boolean {
  if (!isValidHttpUrl(value)) return false;
  try {
    const u = new URL(value);
    // Allow standard image extensions or common CDN/storage paths without extension.
    return IMAGE_EXTENSIONS.test(u.pathname) || u.pathname.includes("/storage/v1/object/");
  } catch {
    return false;
  }
}

export function isValidDestinationUrl(value: string, type: DestinationType): boolean {
  if (value.length < 4 || value.length > PROMO_LIMITS.url) return false;
  if (type === "enquiry") {
    if (value.startsWith("mailto:") || value.startsWith("tel:")) return value.length >= 6;
    return isValidHttpUrl(value);
  }
  return isValidHttpUrl(value);
}

export function parseCsvTags(raw: string, maxItems = 12): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const clean = part.trim().replace(/\s+/g, " ");
    const key = clean.toLowerCase();
    if (clean.length >= 2 && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

export type BusinessInput = {
  name: string;
  logoUrl: string;
  description: string;
  primaryCategory: string;
  subcategory: string;
  productsServices: string;
  location: string;
  serviceAreas: string[];
  websiteUrl: string;
  enquiryMethod: "whatsapp" | "phone" | "email" | "";
  enquiryValue: string;
};

export type BusinessErrors = Partial<Record<keyof BusinessInput, string>>;

export function validateBusinessInput(
  input: BusinessInput,
  allowedCategorySlugs: Set<string>,
  prohibitedSlugs: Set<string>,
): BusinessErrors {
  const errors: BusinessErrors = {};
  if (input.name.trim().length < 2 || input.name.trim().length > PROMO_LIMITS.businessName) {
    errors.name = `Business name must be 2–${PROMO_LIMITS.businessName} characters.`;
  }
  if (input.logoUrl && !isValidImageUrl(input.logoUrl)) {
    errors.logoUrl = "Enter a valid image URL (PNG, JPG, WebP, GIF, or SVG over http/https).";
  }
  if (
    input.description.trim().length < 10 ||
    input.description.trim().length > PROMO_LIMITS.businessDescription
  ) {
    errors.description = `Description must be 10–${PROMO_LIMITS.businessDescription} characters.`;
  }
  if (!allowedCategorySlugs.has(input.primaryCategory)) {
    errors.primaryCategory = "Choose a valid category.";
  } else if (prohibitedSlugs.has(input.primaryCategory)) {
    errors.primaryCategory = "This category is prohibited on GRPLY.";
  }
  if (
    input.productsServices.trim().length < 2 ||
    input.productsServices.trim().length > PROMO_LIMITS.productsServices
  ) {
    errors.productsServices = `List your products or services (2–${PROMO_LIMITS.productsServices} characters).`;
  }
  if (input.location.trim().length < 2 || input.location.trim().length > PROMO_LIMITS.location) {
    errors.location = `Enter your business location (2–${PROMO_LIMITS.location} characters).`;
  }
  if (input.websiteUrl && !isValidHttpUrl(input.websiteUrl)) {
    errors.websiteUrl = "Website must start with http:// or https://.";
  }
  if (input.enquiryValue && input.enquiryValue.trim().length < 3) {
    errors.enquiryValue = "Enquiry contact looks too short.";
  }
  return errors;
}

export type CampaignInput = {
  internalName: string;
  headline: string;
  description: string;
  creativeUrl: string;
  promotedItem: string;
  primaryCategory: string;
  subcategory: string;
  audienceSegments: string[];
  interestTags: string[];
  geoTargeting: string[];
  requiresGeoMatch: boolean;
  serviceArea: string;
  offerText: string;
  startDate: string;
  endDate: string;
  destinationType: DestinationType;
  destinationUrl: string;
  communityIds: string[];
};

export type CampaignErrors = Partial<Record<keyof CampaignInput, string>>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateCampaignInput(
  input: CampaignInput,
  allowedCategorySlugs: Set<string>,
  prohibitedSlugs: Set<string>,
): CampaignErrors {
  const errors: CampaignErrors = {};
  if (input.internalName.trim().length < 2 || input.internalName.trim().length > PROMO_LIMITS.internalName) {
    errors.internalName = `Campaign name must be 2–${PROMO_LIMITS.internalName} characters.`;
  }
  if (input.headline.trim().length < 4 || input.headline.trim().length > PROMO_LIMITS.headline) {
    errors.headline = `Headline must be 4–${PROMO_LIMITS.headline} characters.`;
  }
  if (
    input.description.trim().length < 10 ||
    input.description.trim().length > PROMO_LIMITS.campaignDescription
  ) {
    errors.description = `Description must be 10–${PROMO_LIMITS.campaignDescription} characters.`;
  }
  if (input.creativeUrl && !isValidImageUrl(input.creativeUrl)) {
    errors.creativeUrl = "Creative image must be a valid PNG, JPG, WebP, GIF, or SVG URL.";
  }
  if (input.promotedItem.trim().length < 2 || input.promotedItem.trim().length > PROMO_LIMITS.promotedItem) {
    errors.promotedItem = `Specify the product or service promoted (2–${PROMO_LIMITS.promotedItem} characters).`;
  }
  if (!allowedCategorySlugs.has(input.primaryCategory)) {
    errors.primaryCategory = "Choose a valid category.";
  } else if (prohibitedSlugs.has(input.primaryCategory)) {
    errors.primaryCategory = "Promotions in prohibited categories cannot be created.";
  }
  if (input.audienceSegments.length === 0 && input.interestTags.length === 0) {
    errors.audienceSegments = "Select at least one audience segment or add interest tags.";
  }
  if (!DATE_RE.test(input.startDate)) {
    errors.startDate = "Choose a valid start date.";
  }
  if (!DATE_RE.test(input.endDate)) {
    errors.endDate = "Choose a valid end date.";
  }
  if (DATE_RE.test(input.startDate) && DATE_RE.test(input.endDate) && input.endDate < input.startDate) {
    errors.endDate = "End date must be on or after the start date.";
  }
  if (!DESTINATION_TYPES.includes(input.destinationType)) {
    errors.destinationType = "Choose a valid destination type.";
  }
  if (!isValidDestinationUrl(input.destinationUrl.trim(), input.destinationType)) {
    errors.destinationUrl =
      input.destinationType === "enquiry"
        ? "Enter a valid https://, http://, mailto:, or tel: destination."
        : "Enter a valid URL starting with http:// or https://.";
  }
  return errors;
}

export function calculateCtr(impressions: number, clicks: number): string {
  if (impressions <= 0 || clicks <= 0) return "0.0%";
  const pct = (clicks / impressions) * 100;
  return `${pct.toFixed(1)}%`;
}
