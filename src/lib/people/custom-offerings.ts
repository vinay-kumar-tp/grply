import { LIMITS, normalise, type OfferingDraft, type Visibility } from "./offerings.ts";

export type CustomKind = "service" | "skill" | "product";
type CustomEntry = { label: string; detail: string; productAction: "" | "sell" | "lend" };
export type CustomOfferings = Record<CustomKind, CustomEntry>;

export const customKinds: CustomKind[] = ["service", "skill", "product"];

export function emptyCustomOfferings(): CustomOfferings {
  return {
    service: { label: "", detail: "", productAction: "" },
    skill: { label: "", detail: "", productAction: "" },
    product: { label: "", detail: "", productAction: "" },
  };
}

export function addCustomOfferings(
  existing: OfferingDraft[],
  drafts: CustomOfferings,
  kinds: CustomKind[],
  visibility: Visibility,
): { offerings: OfferingDraft[]; error?: never } | { error: string; offerings?: never } {
  const offerings = [...existing];
  for (const kind of kinds) {
    const entry = drafts[kind];
    const label = entry.label.trim();
    const detail = entry.detail.trim();
    if (!label && !detail && !entry.productAction) continue;
    if (label.length < 2) return { error: `Add a ${kind === "product" ? "item" : kind} name of at least 2 characters.` };
    if (offerings.some((offering) => offering.kind === kind && normalise(offering.label) === normalise(label))) {
      return { error: `“${label}” is already in your list. Edit its details below instead.` };
    }
    if (offerings.length >= LIMITS.offerings) return { error: `You can add up to ${LIMITS.offerings} offerings and interests.` };
    const action = kind === "product" ? (entry.productAction === "sell" ? "For sale" : entry.productAction === "lend" ? "For lending" : "") : "";
    const note = [action, detail].filter(Boolean).join(" · ");
    if (note.length > LIMITS.note) return { error: `Keep the details for “${label}” within ${LIMITS.note} characters.` };
    offerings.push({ kind, label, categorySlug: null, note, visibility });
  }
  return { offerings };
}
