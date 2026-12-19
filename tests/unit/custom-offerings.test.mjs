import { test } from "node:test";
import assert from "node:assert/strict";
import { addCustomOfferings, emptyCustomOfferings } from "../../src/lib/people/custom-offerings.ts";

test("adds separate service, skill and sell/lend drafts with their details", () => {
  const drafts = emptyCustomOfferings();
  drafts.service = { label: "Tailoring", detail: "Weekday evenings", productAction: "" };
  drafts.skill = { label: "Tax advice", detail: "Can explain GST basics", productAction: "" };
  drafts.product = { label: "Kids cycle", detail: "Good condition", productAction: "lend" };
  const result = addCustomOfferings([], drafts, ["service", "skill", "product"], "community");
  assert.deepEqual(result.offerings.map(({ kind, label, note }) => ({ kind, label, note })), [
    { kind: "service", label: "Tailoring", note: "Weekday evenings" },
    { kind: "skill", label: "Tax advice", note: "Can explain GST basics" },
    { kind: "product", label: "Kids cycle", note: "For lending · Good condition" },
  ]);
});

test("rejects incomplete or duplicate entries rather than silently dropping them", () => {
  const drafts = emptyCustomOfferings();
  drafts.service.detail = "Weekends";
  assert.match(addCustomOfferings([], drafts, ["service"], "community").error, /name/);
  drafts.service.label = "Tailoring";
  const first = addCustomOfferings([], drafts, ["service"], "community").offerings;
  assert.match(addCustomOfferings(first, drafts, ["service"], "community").error, /already/);
});

test("validates note length and preserves selected visibility", () => {
  const drafts = emptyCustomOfferings();
  drafts.product = { label: "Cycle", detail: "x".repeat(200), productAction: "sell" };
  assert.match(addCustomOfferings([], drafts, ["product"], "external").error, /200/);
  drafts.product.detail = "";
  assert.equal(addCustomOfferings([], drafts, ["product"], "external").offerings[0].visibility, "external");
});
