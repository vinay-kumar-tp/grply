"use client";

import { useActionState } from "react";
import { reviseDiscoveryRequest, submitDiscoveryRequest, type DiscoveryActionState } from "@/app/actions/discovery";
import { DiscoveryUnlockPanel } from "@/components/discovery/unlock-panel";
import type {
  DiscoveryCategory,
  DiscoveryDestination,
  DiscoveryRequest,
  DiscoveryUnlockPanelData,
} from "@/lib/discovery/types";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Globe2, SearchX } from "lucide-react";

const initialState: DiscoveryActionState = { status: "idle" };

const statusLabels: Record<DiscoveryRequest["status"], string> = {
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

export function DiscoveryRequestPanel({
  query,
  destinations,
  categories,
  requests,
  unlockData,
  selectedDestination,
}: {
  query: string;
  destinations: DiscoveryDestination[];
  categories: DiscoveryCategory[];
  requests: DiscoveryRequest[];
  unlockData: Record<string, DiscoveryUnlockPanelData>;
  selectedDestination?: string;
}) {
  const [state, formAction, pending] = useActionState(submitDiscoveryRequest, initialState);

  return (
    <section aria-label="Across GRPLY" className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-bold">Across GRPLY</h2>
        <p className="mt-1 text-[15px] text-ink-muted">
          Request permission to search for &ldquo;{query}&rdquo; in another community. You won&rsquo;t join it or see its
          private feed or member list.
        </p>
      </div>

      <form action={formAction} className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-700">
            <Globe2 aria-hidden className="size-5" />
          </span>
          <div>
            <h3 className="font-bold">Ask a community admin</h3>
            <p className="mt-0.5 text-sm text-ink-muted">
              Admins review the request. Approval only permits a later, limited matching step.
            </p>
          </div>
        </div>

        {destinations.length > 0 ? (
          <>
            <Field key={selectedDestination} label="Community">
              {({ id, ...props }) => (
                <select
                  {...props}
                  id={id}
                  name="destination"
                  required
                  defaultValue={destinations.some((destination) => destination.community_id === selectedDestination)
                    ? selectedDestination
                    : ""}
                  className="h-12 w-full rounded-xl border border-line-strong bg-surface px-4 text-base text-ink focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
                >
                  <option value="" disabled>
                    Choose a community
                  </option>
                  {destinations.map((destination) => (
                    <option key={destination.community_id} value={destination.community_id}>
                      {destination.name}
                      {destination.category ? ` · ${destination.category}` : ""}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="What do you need?">
              {({ id, ...props }) => (
                <Input
                  {...props}
                  id={id}
                  name="requirement"
                  required
                  minLength={3}
                  maxLength={160}
                  defaultValue={query}
                  placeholder="e.g. a chartered accountant for a small business"
                />
              )}
            </Field>
            <Field label="Category">
              {({ id, ...props }) => (
                <select
                  {...props}
                  id={id}
                  name="category"
                  required
                  defaultValue=""
                  className="h-12 w-full rounded-xl border border-line-strong bg-surface px-4 text-base text-ink focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
                >
                  <option value="" disabled>
                    Choose a category
                  </option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              label="Purpose"
              hint="Explain how you plan to use the match. Do not include phone numbers or private details."
            >
              {({ id, ...props }) => (
                <Textarea {...props} id={id} name="purpose" required minLength={10} maxLength={500} rows={3} />
              )}
            </Field>
            <Field label="Collaboration details" optional>
              {({ id, ...props }) => (
                <Textarea {...props} id={id} name="collaboration" maxLength={300} rows={2} />
              )}
            </Field>
            <p className="text-xs leading-relaxed text-ink-subtle">
              The destination admin will see your GRPLY profile name and this request. No matching member identities
              are shown to admins or to you at this stage.
            </p>
            <Button type="submit" loading={pending} className="w-full sm:w-fit">
              Send discovery request
            </Button>
          </>
        ) : (
          <EmptyState icon={SearchX} title="No communities are open to requests right now">
            <p>Try again later. You can still search people and answers in your current community.</p>
          </EmptyState>
        )}

        {state.message && (
          <p
            role={state.status === "error" ? "alert" : "status"}
            className={state.status === "error" ? "text-sm font-medium text-danger-700" : "text-sm font-medium text-primary-800"}
          >
            {state.message}
          </p>
        )}
      </form>

      <section aria-labelledby="discovery-requests-heading" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="discovery-requests-heading" className="font-bold">
            Your requests
          </h3>
          <span className="text-sm text-ink-subtle">{requests.length}</span>
        </div>
        {requests.length ? (
          <ul className="flex flex-col gap-3">
            {requests.map((request) => (
              <li key={request.request_id}>
                <MyRequestCard request={request} categories={categories} unlockData={unlockData[request.request_id]} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong px-4 py-5 text-sm text-ink-muted">
            Requests you send will appear here with their status.
          </p>
        )}
      </section>
    </section>
  );
}

function MyRequestCard({
  request,
  categories,
  unlockData,
}: {
  request: DiscoveryRequest;
  categories: DiscoveryCategory[];
  unlockData: DiscoveryUnlockPanelData | undefined;
}) {
  const [state, formAction, pending] = useActionState(reviseDiscoveryRequest, initialState);

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-bold">{request.destination_name}</h4>
          <p className="mt-0.5 text-sm text-ink-muted">{request.requirement}</p>
        </div>
        <span className="rounded-full bg-sunken px-3 py-1 text-xs font-semibold text-ink-muted">
          {statusLabels[request.status]}
        </span>
      </div>
      <p className="mt-3 text-xs text-ink-subtle">
        {request.category_label} · Sent {dateLabel(request.created_at)}
      </p>
      {request.response_note && (
        <p className="mt-3 rounded-xl bg-sunken px-3 py-2.5 text-sm text-ink-muted">{request.response_note}</p>
      )}
      {request.status === "approved_for_matching" && request.grant_expires_at && (
        <p className="mt-3 text-sm text-ink-muted">
          Matching approval expires {dateLabel(request.grant_expires_at)}. It does not grant access to the community
          feed or directory.
        </p>
      )}
      {request.status === "approved_for_matching" && (
        <DiscoveryUnlockPanel
          requestId={request.request_id}
          quote={unlockData?.quote ?? null}
          profiles={unlockData?.profiles ?? []}
          connectionStates={unlockData?.connectionStates ?? {}}
          loadError={!unlockData || unlockData.loadError}
        />
      )}
      {request.status === "invitation_offered" && request.destination_invite_code && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-ink-muted">You can choose whether to join. You are not a member unless you accept.</p>
          <ButtonLink href={`/j/${request.destination_invite_code}`} variant="secondary" size="sm">
            View invitation
          </ButtonLink>
        </div>
      )}
      {request.status === "clarification_requested" && (
        <form action={formAction} className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
          <input type="hidden" name="request" value={request.request_id} />
          <Field label="Update what you need">
            {({ id, ...props }) => (
              <Input
                {...props}
                id={id}
                name="requirement"
                required
                minLength={3}
                maxLength={160}
                defaultValue={request.requirement}
              />
            )}
          </Field>
          <Field label="Category">
            {({ id, ...props }) => (
              <select
                {...props}
                id={id}
                name="category"
                required
                defaultValue={request.category_slug}
                className="h-12 w-full rounded-xl border border-line-strong bg-surface px-4 text-base text-ink focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
              >
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Purpose">
            {({ id, ...props }) => (
              <Textarea
                {...props}
                id={id}
                name="purpose"
                required
                minLength={10}
                maxLength={500}
                rows={3}
                defaultValue={request.purpose}
              />
            )}
          </Field>
          <Field label="Collaboration details" optional>
            {({ id, ...props }) => (
              <Textarea
                {...props}
                id={id}
                name="collaboration"
                maxLength={300}
                rows={2}
                defaultValue={request.collaboration_details ?? ""}
              />
            )}
          </Field>
          <Button type="submit" variant="secondary" loading={pending} className="w-full sm:w-fit">
            Send updated request
          </Button>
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
