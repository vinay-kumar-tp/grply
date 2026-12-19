import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestSampleCommunities } from "../../src/lib/discovery/sample-suggestions.ts";

const communities = [
  { name: "Home Maintenance and Repair Services", category: "Home services", description: "Everyday home repairs." },
  { name: "Tutors and Education Professionals", category: "Tutors & education", description: "Subject support and learning resources." },
  { name: "Fitness Trainers", category: "Fitness & sports", description: "Fitness sessions." },
  { name: "Chartered Accountants and Tax Professionals", category: "Accounting & tax", description: "Accounts and tax practices." },
  { name: "Software Developers", category: "Software & IT", description: "Web and cloud engineering." },
  { name: "Retailers", category: "Retail & distribution", description: "Local retailers." },
];

test("suggestions use relevant directory information and category aliases", () => {
  assert.deepEqual(suggestSampleCommunities("maths tutor", communities).map((c) => c.name), [
    "Tutors and Education Professionals",
  ]);
  assert.deepEqual(suggestSampleCommunities("electrician", communities).map((c) => c.category), ["Home services"]);
  assert.deepEqual(suggestSampleCommunities("yoga", communities).map((c) => c.category), ["Fitness & sports"]);
  assert.deepEqual(suggestSampleCommunities("income tax", communities).map((c) => c.category), ["Accounting & tax"]);
  assert.deepEqual(suggestSampleCommunities("website developer retail", communities).map((c) => c.category), ["Software & IT"]);
});

test("unrelated and empty queries do not suggest arbitrary communities", () => {
  assert.deepEqual(suggestSampleCommunities("wedding cake", communities), []);
  assert.deepEqual(suggestSampleCommunities("the", communities), []);
});
