"use server";

import { redirect } from "next/navigation";
import { categories, type CategorySlug } from "@/components/domain/category-icon";
import type { OfferingKind } from "@/components/ui/chip";
import { contactLink } from "@/lib/connections/rules";
import { getViewer } from "@/lib/data/viewer";
import { LIMITS, normalise, type OfferingDraft, type Visibility } from "@/lib/people/offerings";
import { createClient } from "@/lib/supabase/server";

export type ProfilePayload = {
  name: string;
  headline: string;
  locality: string;
  bio: string;
  offerings: OfferingDraft[];
  contact: { method: "whatsapp" | "phone" | "email"; value: string } | null;
  /** Consent to be discoverable beyond the current community. */
  discoverable: boolean;
  previewInCommunitySearch: boolean;
  /** Shown when neighbours in your communities search for people. */
  searchable: boolean;
  /** Explicit consent to show the contact to accepted connections. */
  shareContact: boolean;
  /** Explicit member choice for community-admin-approved promotions on Home. */
  promotionsEnabled?: boolean;
};

export type SaveResult = { ok: false; message: string };

const KINDS: OfferingKind[] = ["service", "skill", "product", "interest"];
const VISIBILITIES: Visibility[] = ["community", "external", "hidden"];
const METHODS = ["whatsapp", "phone", "email"] as const;

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";

/**
 * Saves the onboarding or edit-profile form in one go. Row-level security
 * already limits every write to the signed-in person; this validates input
 * so the database constraints are never the first line of feedback.
 */
export async function saveProfile(payload: ProfilePayload, mode: "onboarding" | "edit"): Promise<SaveResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Your session has ended. Please sign in again." };

  const name = clean(payload.name, LIMITS.name);
  if (name.length < 1) return { ok: false, message: "Please add your name so neighbours know who you are." };

  const seen = new Set<string>();
  const offerings = (Array.isArray(payload.offerings) ? payload.offerings : [])
    .map((o) => ({
      kind: KINDS.includes(o.kind) ? o.kind : "skill",
      label: clean(o.label, LIMITS.label),
      category_slug: o.categorySlug && o.categorySlug in categories ? (o.categorySlug as CategorySlug) : null,
      note: clean(o.note, LIMITS.note) || null,
      // Interests stay inside the community; they're for finding people like you.
      visibility: o.kind === "interest" ? "community" : VISIBILITIES.includes(o.visibility) ? o.visibility : "community",
    }))
    .filter((o) => {
      const key = `${o.kind}:${normalise(o.label)}`;
      if (o.label.length < 2 || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, LIMITS.offerings);

  const contactValue = clean(payload.contact?.value, 120);
  const contactMethod = METHODS.find((m) => m === payload.contact?.method);
  if (contactMethod && contactValue && !contactLink(contactMethod, contactValue)) {
    return {
      ok: false,
      message: contactMethod === "email" ? "Please enter a valid email address." : "Please enter a valid phone number.",
    };
  }

  const supabase = await createClient();

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      display_name: name,
      headline: clean(payload.headline, LIMITS.headline) || null,
      locality: clean(payload.locality, LIMITS.locality) || null,
      bio: clean(payload.bio, LIMITS.bio) || null,
      discoverable: payload.searchable !== false,
      ...(mode === "onboarding" ? { onboarded_at: new Date().toISOString() } : {}),
    })
    .eq("id", viewer.id);
  if (profileError) return { ok: false, message: "We couldn't save your profile. Please try again." };

  // Replace the offering list as a whole; it is small and edited as one set.
  const { error: deleteError } = await supabase.from("offerings").delete().eq("user_id", viewer.id);
  if (deleteError) return { ok: false, message: "We couldn't update what you offer. Please try again." };
  if (offerings.length > 0) {
    const { error } = await supabase
      .from("offerings")
      .insert(offerings.map((o) => ({ ...o, user_id: viewer.id })));
    if (error) return { ok: false, message: "We couldn't save what you offer. Please try again." };
  }

  // Replace rather than upsert: users may update method/value, never user_id.
  const { error: contactDeleteError } = await supabase.from("profile_contacts").delete().eq("user_id", viewer.id);
  if (contactDeleteError) return { ok: false, message: "We couldn't update your contact details. Please try again." };
  if (contactMethod && contactValue) {
    const { error } = await supabase
      .from("profile_contacts")
      .insert({
        user_id: viewer.id,
        method: contactMethod,
        value: contactValue,
        share_with_connections: payload.shareContact === true,
      });
    if (error) return { ok: false, message: "We couldn't save your contact details. Please try again." };
  }

  if (viewer.current) {
    const { error } = await supabase
      .from("memberships")
      .update({
        discoverable_externally: Boolean(payload.discoverable),
        preview_in_community_search: Boolean(payload.discoverable && payload.previewInCommunitySearch),
      })
      .eq("community_id", viewer.current.id)
      .eq("user_id", viewer.id);
    if (error) return { ok: false, message: "We couldn't save your discovery choice. Please try again." };
  }

  if (typeof payload.promotionsEnabled === "boolean") {
    const updatePreference = () =>
      supabase
        .from("member_promotion_preferences")
        .update({ promotions_enabled: payload.promotionsEnabled })
        .eq("user_id", viewer.id)
        .select("user_id")
        .maybeSingle();
    const { data: updatedPreference, error: updateError } = await updatePreference();
    if (updateError) return { ok: false, message: "We couldn't save your promotion preference. Please try again." };

    if (!updatedPreference) {
      const { error: insertError } = await supabase
        .from("member_promotion_preferences")
        .insert({ user_id: viewer.id, promotions_enabled: payload.promotionsEnabled });
      if (insertError?.code === "23505") {
        const { data: retriedPreference, error: retryError } = await updatePreference();
        if (retryError || !retriedPreference) {
          return { ok: false, message: "We couldn't save your promotion preference. Please try again." };
        }
      } else if (insertError) {
        return { ok: false, message: "We couldn't save your promotion preference. Please try again." };
      }
    }
  }

  redirect(mode === "onboarding" ? "/home?welcome=1" : "/me?saved=1");
}
