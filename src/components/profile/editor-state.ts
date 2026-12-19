import type { ProfilePayload } from "@/app/actions/profile";
import type { OfferingKind } from "@/components/ui/chip";
import { normalise, type OfferingDraft } from "@/lib/people/offerings";

export type EditorState = ProfilePayload & { contactMethod: "whatsapp" | "phone" | "email"; contactValue: string };

export function toPayload(state: EditorState): ProfilePayload {
  return {
    name: state.name,
    headline: state.headline,
    locality: state.locality,
    bio: state.bio,
    offerings: state.offerings,
    discoverable: state.discoverable,
    previewInCommunitySearch: state.previewInCommunitySearch,
    searchable: state.searchable,
    shareContact: state.shareContact,
    promotionsEnabled: state.promotionsEnabled ?? true,
    contact: state.contactValue.trim() ? { method: state.contactMethod, value: state.contactValue } : null,
  };
}

export const hasOffering = (offerings: OfferingDraft[], kind: OfferingKind, label: string) =>
  offerings.some((o) => o.kind === kind && normalise(o.label) === normalise(label));

export const toggleOffering = (offerings: OfferingDraft[], draft: OfferingDraft) =>
  hasOffering(offerings, draft.kind, draft.label)
    ? offerings.filter((o) => !(o.kind === draft.kind && normalise(o.label) === normalise(draft.label)))
    : [...offerings, draft];
