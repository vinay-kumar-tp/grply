"use client";

import { useActionState } from "react";
import { reviewDiscoveryRequest, type DiscoveryActionState } from "@/app/actions/discovery";
import type { AdminDiscoveryRequest } from "@/lib/discovery/types";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";

const initialState: DiscoveryActionState = { status: "idle" };

const statusLabels: Record<AdminDiscoveryRequest["status"], string> = {
  pending: "Pending",
  approved_for_matching: "Approved for matching",
  invitation_offered: "Invitation offered",
  clarification_requested: "Clarification requested",
  rejected: "Rejected",
  expired: "Expired",
  revoked: "Revoked",
};

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

export function DiscoveryAdminQueue({ requests }: { requests: AdminDiscoveryRequest[] }) {
  if (!requests.length) {
    return (
      <p className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-sm text-ink-muted">
        No discovery requests have been submitted to this community.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-4">
      {requests.map((request) => (
        <li key={request.request_id}>
          <RequestReviewCard request={request} />
        </li>
      ))}
    </ul>
  );
}

function RequestReviewCard({ request }: { request: AdminDiscoveryRequest }) {
  const [state, formAction, pending] = useActionState(reviewDiscoveryRequest, initialState);
  const canDecide = request.status === "pending" || request.status === "clarification_requested";
  const canRevoke = request.status === "approved_for_matching";

  return (
    <article className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{request.requester_display_name}</h2>
          {(request.requester_headline || request.requester_locality) && (
            <p className="mt-1 text-sm text-ink-muted">
              {[request.requester_headline, request.requester_locality].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        <span className="rounded-full bg-sunken px-3 py-1 text-xs font-semibold text-ink-muted">
          {statusLabels[request.status]}
        </span>
      </div>

      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">Need</dt>
          <dd className="mt-1 text-[15px] font-medium">{request.requirement}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">Category</dt>
          <dd className="mt-1 text-[15px]">{request.category_label}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">Purpose</dt>
          <dd className="mt-1 text-[15px] leading-relaxed text-ink-muted">{request.purpose}</dd>
        </div>
        {request.collaboration_details && (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">Collaboration details</dt>
            <dd className="mt-1 text-[15px] leading-relaxed text-ink-muted">{request.collaboration_details}</dd>
          </div>
        )}
      </dl>

      <p className="mt-4 text-xs text-ink-subtle">Received {dateLabel(request.created_at)}</p>
      {request.grant_expires_at && request.status === "approved_for_matching" && (
        <p className="mt-2 text-sm text-ink-muted">Matching permission expires {dateLabel(request.grant_expires_at)}.</p>
      )}
      {request.response_note && (
        <p className="mt-3 rounded-xl bg-sunken px-3 py-2.5 text-sm text-ink-muted">{request.response_note}</p>
      )}

      {(canDecide || canRevoke) && (
        <form action={formAction} className="mt-5 flex flex-col gap-3 border-t border-line pt-4">
          <input type="hidden" name="request" value={request.request_id} />
          <Field label={canRevoke ? "Note to requester" : "Response to requester"} optional>
            {({ id, ...props }) => (
              <Textarea
                {...props}
                id={id}
                name="response"
                maxLength={500}
                rows={2}
                placeholder="Keep the response brief and helpful"
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            {canDecide && (
              <>
                <Button type="submit" name="decision" value="approve" loading={pending}>
                  Approve matching only
                </Button>
                <Button type="submit" name="decision" value="invite" variant="secondary" disabled={pending}>
                  Offer invitation
                </Button>
                <Button type="submit" name="decision" value="clarify" variant="secondary" disabled={pending}>
                  Request clarification
                </Button>
                <Button type="submit" name="decision" value="reject" variant="danger" disabled={pending}>
                  Reject
                </Button>
              </>
            )}
            {canRevoke && (
              <Button type="submit" name="decision" value="revoke" variant="danger" loading={pending}>
                Revoke approval
              </Button>
            )}
          </div>
          {state.message && (
            <p role={state.status === "error" ? "alert" : "status"} className="text-sm text-ink-muted">
              {state.message}
            </p>
          )}
        </form>
      )}
    </article>
  );
}
