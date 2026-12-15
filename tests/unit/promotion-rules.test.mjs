import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculateCtr,
  isValidDestinationUrl,
  isValidImageUrl,
  parseCsvTags,
  validateBusinessInput,
  validateCampaignInput,
} from "../../src/lib/promotions/validation.ts";
import { DEFAULT_FREQUENCY_POLICY, selectHomePromotions } from "../../src/lib/promotions/matching.ts";

const allowed = new Set(["education", "home-services", "healthcare", "restricted-prohibited"]);
const prohibited = new Set(["restricted-prohibited"]);

test("business profile validation catches missing fields, bad URLs and prohibited categories", () => {
  const errors = validateBusinessInput(
    {
      name: "A",
      logoUrl: "ftp://bad.example/logo.png",
      description: "Too short",
      primaryCategory: "restricted-prohibited",
      subcategory: "",
      productsServices: "X",
      location: "B",
      serviceAreas: [],
      websiteUrl: "not-a-url",
      enquiryMethod: "phone",
      enquiryValue: "12",
    },
    allowed,
    prohibited,
  );
  assert.ok(errors.name);
  assert.ok(errors.logoUrl);
  assert.ok(errors.description);
  assert.ok(errors.primaryCategory);
  assert.ok(errors.productsServices);
  assert.ok(errors.location);
  assert.ok(errors.websiteUrl);
  assert.ok(errors.enquiryValue);
});

test("campaign validation checks dates, prohibited categories, audience, and destination URLs", () => {
  const errors = validateCampaignInput(
    {
      internalName: "Batch 1",
      headline: "Maths Coaching",
      description: "Small-group CBSE maths classes in Jayanagar.",
      creativeUrl: "https://example.com/banner.png",
      promotedItem: "Class 10 Maths",
      primaryCategory: "education",
      subcategory: "",
      audienceSegments: ["parents"],
      interestTags: [],
      geoTargeting: ["Jayanagar"],
      requiresGeoMatch: true,
      serviceArea: "Jayanagar",
      offerText: "",
      startDate: "2026-12-20",
      endDate: "2026-12-10",
      destinationType: "website",
      destinationUrl: "javascript:alert(1)",
      communityIds: [],
    },
    allowed,
    prohibited,
  );
  assert.ok(errors.endDate);
  assert.ok(errors.destinationUrl);

  assert.equal(isValidImageUrl("https://cdn.example.com/img.webp"), true);
  assert.equal(isValidImageUrl("https://cdn.example.com/doc.pdf"), false);
  assert.equal(isValidDestinationUrl("mailto:team@example.com", "enquiry"), true);
  assert.equal(isValidDestinationUrl("mailto:team@example.com", "website"), false);
});

test("parseCsvTags trims, deduplicates case-insensitively and caps count", () => {
  assert.deepEqual(parseCsvTags("Maths, maths, Coding, a, Physics"), ["Maths", "Coding", "Physics"]);
});

test("frequency policy enforces organic gap, max per visit, and daily cap", () => {
  const items = [{ id: "1" }, { id: "2" }];
  assert.deepEqual(selectHomePromotions(items, 4, 0, DEFAULT_FREQUENCY_POLICY), []);
  assert.deepEqual(selectHomePromotions(items, 5, 0, DEFAULT_FREQUENCY_POLICY), [{ id: "1" }]);
  assert.deepEqual(selectHomePromotions(items, 10, 2, DEFAULT_FREQUENCY_POLICY), []);
  assert.deepEqual(selectHomePromotions([], 10, 0, DEFAULT_FREQUENCY_POLICY), []);
});

test("CTR calculation handles zero impressions safely", () => {
  assert.equal(calculateCtr(0, 0), "0.0%");
  assert.equal(calculateCtr(10, 2), "20.0%");
  assert.equal(calculateCtr(3, 1), "33.3%");
});
