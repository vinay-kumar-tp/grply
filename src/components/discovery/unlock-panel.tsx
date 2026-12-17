"use client";

import { useState, useTransition } from "react";
import { CreditCard, ShieldCheck, Sparkles } from "lucide-react";
import { unlockDiscoveryRequest, type DiscoveryUnlockActionState } from "@/app/actions/discovery";
import { Avatar } from "@/components/ui/avatar";
import { SampleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OfferingChip } from "@/components/ui/chip";
import { ConnectButton } from "@/components/connections/connect-button";
import type { ConnectionState } from "@/lib/connections/rules";
import type { DiscoveryUnlockQuote, UnlockedDiscoveryProfile } from "@/lib/discovery/types";

const initialState: DiscoveryUnlockActionState = { status: "idle" };

function dateLabel(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

export function DiscoveryUnlockPanel({
  requestId,
  quote,
  profiles,
  connectionStates,
  loadError = false,
}: {
  requestId: string;
  quote: DiscoveryUnlockQuote | null;
  profiles: UnlockedDiscoveryProfile[];
  connectionStates: Record<string, ConnectionState>;
  loadError?: boolean;
}) {
  const [state, setState] = useState(initialState);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const unlockedQuote = quote?.state === "unlocked" ? quote : null;
  const unlockableQuote =
    quote?.state === "available" || quote?.state === "entitlement_expired" ? quote : null;

  function submitUnlock(formData: FormData) {
    startTransition(async () => {
      const nextState = await unlockDiscoveryRequest(state, formData);
      setState(nextState);
      setConfirming(false);
    });
  }

  const noLongerAvailable =
    quote?.state === "no_longer_available" || (quote?.state === "unlocked" && profiles.length === 0);
  const showActionMessage =
    state.status === "unlocked"
      ? unlockedQuote !== null && profiles.length > 0
      : state.status === "error" ||
        state.status === "unavailable" ||
        state.status === "insufficient_credits";

  return (
    <section aria-label="Sample discovery unlock" className="mt-4 rounded-2xl bg-sunken p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-700">
          <CreditCard aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h5 className="font-bold text-ink">Sample discovery unlock</h5>
            <SampleBadge />
          </div>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            Credits are simulated, have no cash value, and do not involve payments or banking details.
          </p>
        </div>
      </div>

      {loadError || !quote ? (
        <p role="alert" className="mt-4 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-800">
          We couldn&rsquo;t check unlock eligibility. No profiles are shown until it can be verified.
        </p>
      ) : quote.state === "demo_only" ? (
        <p className="mt-4 text-sm text-ink-muted">
          Simulated credits are available only for approved sample-community requests. No real payment option is enabled.
        </p>
      ) : quote.state === "grant_unavailable" ? (
        <p className="mt-4 text-sm text-ink-muted">
          This approval has expired or was revoked. Ask the community admin to approve a new request.
        </p>
      ) : quote.state === "no_matches" ? (
        <p className="mt-4 text-sm text-ink-muted">No matching members currently available. No credits were used.</p>
      ) : noLongerAvailable ? (
        <p className="mt-4 text-sm text-ink-muted">
          No matching members are available now. Member consent or eligibility may have changed.
        </p>
      ) : unlockedQuote && profiles.length > 0 ? (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">
              Profiles unlocked
              {dateLabel(unlockedQuote.unlocked_until) ? ` · Access until ${dateLabel(unlockedQuote.unlocked_until)}` : ""}
            </p>
            <span className="text-xs text-ink-subtle">
              {unlockedQuote.credit_balance ?? "—"} simulated credits left
            </span>
          </div>
          {profiles[0]?.network_familiarity && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink-muted">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-600" />
              <span>
                {profiles[0].network_familiarity === "strong" ? "Strong" : "Some"} network familiarity. This reflects
                consented community connection patterns, not service quality or reliability.
              </span>
            </p>
          )}
          <ul className="mt-3 flex flex-col gap-3">
            {profiles.map((profile, index) => (
              <li key={`${profile.candidate_id}-${profile.offering_id}-${index}`}>
                <article className="flex gap-3 rounded-xl border border-line bg-surface p-3.5 sm:gap-4 sm:p-4">
                  <Avatar name={profile.display_name} src={profile.avatar_url} size="lg" />
                  <div className="min-w-0 flex-1">
                    <h6 className="font-bold text-ink">{profile.display_name}</h6>
                    {profile.headline && <p className="mt-0.5 text-sm text-ink-muted">{profile.headline}</p>}
                    <div className="mt-2">
                      <OfferingChip kind={profile.offering_kind} label={profile.offering_label} />
                    </div>
                    {profile.locality && <p className="mt-2 text-sm text-ink-subtle">Service area: {profile.locality}</p>}
                    <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-ink-muted">
                      <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0 text-primary-600" />
                      {profile.match_reason}
                    </p>
                    <ConnectButton
                      person={{ id: profile.candidate_id, name: profile.display_name }}
                      offering={{ id: profile.offering_id, label: profile.offering_label }}
                      discoveryRequestId={requestId}
                      state={connectionStates[profile.candidate_id] ?? { kind: "none" }}
                      explainUnavailable
                      label="Request connection"
                      size="sm"
                      className="mt-3"
                    />
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          {quote.state === "entitlement_expired" && (
            <p className="mt-4 text-sm text-ink-muted">Your seven-day profile unlock expired. You can renew it below.</p>
          )}
          {quote.state === "insufficient_credits" ? (
            <p className="mt-4 text-sm text-ink-muted">
              Not enough simulated credits. Balance: {quote.credit_balance ?? 0}; unlock price: {quote.unlock_price}.
            </p>
          ) : unlockableQuote ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-muted">
                Eligible profiles are available. Unlock: {unlockableQuote.unlock_price} credits · Balance:{" "}
                {unlockableQuote.credit_balance ?? 0} credits.
              </p>
              {!confirming && (
                <Button type="button" variant="secondary" size="sm" onClick={() => setConfirming(true)}>
                  Review unlock
                </Button>
              )}
            </div>
          ) : null}

          {confirming && unlockableQuote && (
            <div className="mt-4 rounded-xl border border-primary-200 bg-surface p-4">
              <p className="text-sm font-semibold text-ink">
                Use {unlockableQuote.unlock_price} simulated credits to unlock eligible profiles?
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                GRPLY will check consent and eligibility again before revealing profiles. Access lasts seven days.
              </p>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="ghost" onClick={() => setConfirming(false)} disabled={pending}>
                  Cancel
                </Button>
                <form action={submitUnlock}>
                  <input type="hidden" name="request" value={requestId} />
                  <Button type="submit" loading={pending} className="w-full sm:w-auto">
                    Confirm unlock · {unlockableQuote.unlock_price} credits
                  </Button>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      {state.message && !loadError && showActionMessage && (
        <p
          role={state.status === "error" || state.status === "unavailable" ? "alert" : "status"}
          className={`mt-3 text-sm ${state.status === "error" || state.status === "unavailable" ? "font-medium text-danger-700" : "text-ink-muted"}`}
        >
          {state.message}
        </p>
      )}
    </section>
  );
}
