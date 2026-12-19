# GRPLY: Complete product and technical handover

**Snapshot:** 19 December 2026. This document describes the code and uncommitted working tree inspected on this date, not a promise that every feature is production-ready. It is intended to give another AI assistant, engineer, reviewer or product collaborator enough context to continue working on GRPLY.

**Read this first:** the founder's latest explicit decisions take precedence. [CLAUDE.md](../CLAUDE.md) sets working principles; [README.md](../README.md) contains the product vision; [BLUEPRINT.md](./BLUEPRINT.md) is the original approved blueprint; and [project_objective.md](../project_objective.md) is a historical strategy brief. These documents contain ideas that are not necessarily implemented or approved for release. When they conflict with the current code, distinguish the original intention from current behavior rather than silently changing the blueprint.

**Working-tree warning:** the last inspected commit was `312185b` (`feat: complete cross-community connections and removal security`). Many later changes, including community creation, roster-based join requests, sign-in changes, onboarding changes and community match previews, were uncommitted. Do not assume a fresh checkout contains them. Do not reset, clean, stash, revert, stage, commit, push, deploy or apply hosted migrations without the founder's instruction.

## 1. Product and current direction

GRPLY is a mobile-first community knowledge and discovery prototype for Indian users. It aims to make useful information in existing residential, professional, student and local communities easier to discover and act on. WhatsApp is already where many communities communicate; GRPLY is intended to complement it, not replace it.

The central problem is that recommendations, skills, needs and answers get buried in conversations. A member can ask a question, find a relevant community answer or person, and potentially request a connection. The product also explores discovery between communities, but access is controlled by communities and individual members.

Important product constraints:

- The real value proposition and business model remain to be validated with users. Avoid presenting hypothetical differentiation, demand intelligence or monetization as proven.
- The original blueprint prioritizes a focused community knowledge experience, not a large marketplace or social network.
- Do not scrape WhatsApp, import private chats, assume a WhatsApp Business API, or send automated messages.
- Sample people, communities and promotions are fictional; do not describe them as verified people, genuine recommendations or real traction.
- **Community Business Promotions is implemented but experimental. Its inclusion in the MVP is undecided. Do not expose it to real communities or deploy it without founder approval.** Do not remove the implementation or alter the original blueprint merely to resolve the scope mismatch.

### What is implemented versus requested

| Area | Current status |
|---|---|
| Local community knowledge, search, profiles and connection requests | Implemented with database authorization and tests. |
| Community creation and approval-based joining | Implemented in the working tree for signed-in, non-guest users; the latest migration is uncommitted. |
| Community discovery request and admin review | Implemented. Approval permits narrowly scoped matching, not community membership. |
| Matching, simulated credits and cross-community connections | Implemented at database and UI levels for the constrained sample scenario; normal guest access cannot currently complete the entire flow. Real-money unlock is not implemented. |
| Community relevance previews | Implemented in the working tree using visible offerings and separate consent; the latest migration is uncommitted. These are estimates, not guaranteed provider results. |
| Business promotions | Implemented, sample-only experimental prototype; not approved for real communities or deployment. |
| Full multi-role guest sandbox | **Not implemented.** The founder wants a session-only private demo with switchable fictional member, admin, recipient and business roles. The current guest implementation does not do this. |
| Legal and production readiness | Incomplete. Legal placeholders, configuration, privacy review and operational readiness must be resolved before real use. Passing tests is not a production-readiness declaration. |

## 2. Stack and repository map

- **Frontend and server:** Next.js 16 App Router, React, TypeScript, Tailwind CSS and local reusable UI components. Server Components fetch data; interactive forms use Client Components and Server Actions.
- **Backend:** Supabase Auth and Postgres. Application requests use the signed-in user's Supabase session and database Row Level Security (RLS), column grants and guarded functions.
- **Search:** PostgreSQL full-text and trigram matching plus explicit synonym/ranking logic; it is not an embedding or AI search system.
- **Testing:** Node's test runner for unit tests; PGlite for database migrations, RPCs and RLS tests. Docker is needed for the full local Supabase stack, not for the in-memory database tests.
- **Local backend:** `supabase/config.jsonc` configures the local API, database, auth and seed files. It does not prove that any hosted environment has the same schema.

| Location | Responsibility |
|---|---|
| [`src/app`](../src/app) | App Router pages, route handlers, authentication and Server Actions. |
| [`src/components`](../src/components) | Feature UI and shared controls, including forms, navigation, badges and feedback. |
| [`src/lib/data`](../src/lib/data) | Server-side data access and transformations. `getViewer()` centralizes per-request user, profile, memberships and selected community. |
| [`src/lib`](../src/lib) | Search, connection, request, moderation, promotion and roster rules. |
| [`supabase/migrations`](../supabase/migrations) | Ordered schema changes, RLS, grants, triggers and database functions. Later migrations override some earlier behavior; read the latest definitions. |
| [`supabase/seed.sql`](../supabase/seed.sql), [`supabase/seed_ecosystem.sql`](../supabase/seed_ecosystem.sql) | Fictional demo content and a larger structured sample ecosystem. |
| [`tests/unit`](../tests/unit), [`tests/db`](../tests/db) | Unit and database authorization/integration tests. |
| [`docs`](.) | Historical blueprint, setup, pilot guidance and this handover. |

[`src/proxy.ts`](../src/proxy.ts) and [`src/lib/supabase/proxy.ts`](../src/lib/supabase/proxy.ts) refresh/validate session cookies. This is not the authorization boundary: database RLS and RPC checks remain authoritative. The current community is selected from the user's memberships using a cookie, not an unrestricted client-supplied community.

## 3. Screens and routes

The main navigation is **Home, Find, Ask, Community and Me**, with layouts adapted to mobile and desktop.

| Route | Purpose and access |
|---|---|
| `/` | Landing page and entry to sign-in or demo. |
| `/sign-in` | Google OAuth and email code/sign-in flow; depends on Supabase/provider configuration. |
| `/j/[code]` | Community invite preview, join/request-to-join and guest-demo entry. |
| `/onboarding` | Profile and offering setup, with optional steps. |
| `/home` | Personal community overview: relevant needs, similar interests, offerings, recent activity and incoming connections. Sample sponsored content may appear under its rules. |
| `/find` | Search people and knowledge in the selected community, then eligible sample sponsored content and Across GRPLY community previews. Tabs separate result types. |
| `/ask` | Create a community request, with suggestions for similar existing content. |
| `/r/[id]`, `/r/[id]/edit` | Request thread, replies, solved state and author editing. Nonmember previews are deliberately limited. |
| `/p/[id]` | Accessible member profile and connection actions, subject to visibility and context. |
| `/community` | Selected community feed; `/community/members` and `/community/about` provide members and community details. |
| `/community/new` | Create a real community as a signed-in non-guest. Guest creation is currently blocked. |
| `/community/requests`, `/community/roster` | Real-community admin review of join requests and the private membership roster. |
| `/community/discovery` | Destination-admin queue for cross-community discovery requests. |
| `/community/promotions` | Admin review and settings for the experimental sample promotion module. |
| `/community/reports` | Real-community moderation and review tools. |
| `/community/pulse` | Privacy-thresholded community demand aggregates. |
| `/community/samples` | Fictional sample-community directory for guests. |
| `/me`, `/me/edit`, `/me/connections` | Profile, privacy choices, contact settings and connection inbox/history. |
| `/business` | Sample-only business promotion workspace; currently requires a non-guest signed-in account. |
| `/privacy`, `/terms` | Draft legal pages with visible unresolved placeholders. |
| `/design` | Internal design/style page. |
| `/auth/callback`, `/auth/sign-out`, `/promo/[id]/go` | Auth callback, sign-out and promotion click redirect handlers. |

## 4. Identity, authentication and environments

### Real sign-in

The sign-in screen supports Google OAuth and email. The email form requests a six-digit OTP via Supabase and verifies the entered code; magic-link callbacks also exist. Actual delivery depends on the configured provider, SMTP credentials and redirect URLs. No secret values belong in this document or source control.

Local configuration currently enables email OTP and references Gmail SMTP environment variables in the ignored `supabase/.env`. This is a configuration, **not proof** that mail delivery is currently working. `docs/SETUP.md` also describes Mailpit and is partly outdated; inspect the current configuration before giving setup instructions. SMS/phone OTP is disabled: a mobile number entered elsewhere is not verified by login OTP.

Only public Supabase URL/publishable configuration belongs in browser-visible variables. Never put a service-role key in client code or a `NEXT_PUBLIC_` variable. The auth proxy refreshes the session; server code checks claims and the database checks permissions. Use the existing safe redirect helper for post-login paths.

### Guest demo

`/j/BANYANDEMO` can start a Supabase anonymous guest session and join a fictional sample community. Guests can explore sample content and interact with their own demo activity. The database is designed so guests cannot join real communities or see other guests' private activity; real accounts and sample member discovery remain separated. Simulated responses and demo events are labelled or classified as such.

Current limitations are significant:

- Guests cannot create communities, manage a business/campaign, use real-community moderation or act as admins of the seeded communities.
- Existing guest demo helpers can create clearly simulated replies, helpful reactions and connection responses. They do **not** provide real separate role logins.
- Discovery requests can be submitted within the sample realm, but the normal guest journey has no general destination-admin role switch. Sample-credit unlock specifically requires an authenticated synthetic sample user; an ordinary anonymous guest is not automatically such a user. Do not promise that a normal guest can approve, unlock and connect end to end.
- Exiting signs out; do not assume it deletes all database rows. A private, session-only multi-role sandbox with clear cleanup was requested and has not been built.
- Switching between fictional roles must not be implemented by weakening RLS, granting guest access to real data, or altering shared sample data visible to other guests.

For a different real account, the current UI has **Me → Sign out**. Guest mode has an **Exit** action. Do not confuse signing out with implementing a multi-role demo.

Sources: [`src/app/j/[code]/actions.ts`](../src/app/j/%5Bcode%5D/actions.ts), [`src/app/actions/community.ts`](../src/app/actions/community.ts), [`20261207000000_guest_demo_and_join.sql`](../supabase/migrations/20261207000000_guest_demo_and_join.sql), [`20261225000000_phase_e_demo_credit_unlock.sql`](../supabase/migrations/20261225000000_phase_e_demo_credit_unlock.sql).

## 5. Communities, invitations and membership

### Existing and new communities

A community has a name, kind, city/locality, description, invite code, sample flag and discovery settings. A user may belong to multiple communities; the community switcher changes the currently selected one. Member/admin role is stored per membership, not globally.

An invite page shows limited community information before joining. Existing open communities can still be joined via their code, subject to realm and removal checks. Newly created real communities require admin approval. A signed-in, non-guest user creates a community and becomes its admin; creation is limited to three real communities per creator in the current database function.

The About page provides an invite link, code, QR and user-initiated WhatsApp sharing. An invite is not permission to bypass removal or approval. `NEXT_PUBLIC_SITE_URL` must match the intended origin for generated links.

### Approval-based joining

1. The requester opens a real approval-only invite and signs in.
2. They enter an Indian mobile number and an optional note. The number is normalized, but **not OTP-verified**.
3. The server records a pending request and checks the private admin roster for a matching normalized number. An existing match is a clue, not proof of identity.
4. An admin sees the request, a phone hint, roster-match status, any already-claimed warning, and relevant cross-community discovery context where available.
5. The admin explicitly accepts or rejects. A matching roster entry never auto-approves. An offered discovery invitation is not automatic membership.
6. Rejected requests and daily request volume are subject to database limits. Removed users cannot bypass the removal barrier through an invite or direct membership insert.

Admins can add roster entries manually or upload `.xlsx`, `.csv`, `.txt` or `.tsv`; old `.xls` and CAD are not supported. The parser recognizes common name/phone headers, accepts at most 2 MB and 2,000 rows, and normalizes Indian mobile formats. Admins must attest they have permission to use the list. The private roster and join request numbers are sensitive; do not expose them as a public directory or treat them as verified contact details.

Sources: [`src/app/actions/membership.ts`](../src/app/actions/membership.ts), [`src/lib/roster/parse.ts`](../src/lib/roster/parse.ts), [`20261227000000_community_creation_join_approval.sql`](../supabase/migrations/20261227000000_community_creation_join_approval.sql).

## 6. Profiles, offerings and privacy controls

Onboarding and Me → Edit collect a display name and optional headline, locality, bio, offerings and contact method. Onboarding has Continue and Skip choices; service, skill and sell/lend entries have different input fields. Current form data is normalized to the existing offering model:

| Type | Meaning |
|---|---|
| `service` | Work or service a member offers. |
| `skill` | Knowledge or skill a member can share. |
| `product` | Something offered for sale, lending or giving away. |
| `interest` | A topic the member is interested in; not a provider offering. |

Offerings have `community`, `external` or `hidden` visibility and an active state. Interests are kept community-visible by the profile action and are not treated as provider offerings for cross-community matching. The profile save action replaces the user's small offering set and contact record; it is not a single database transaction across all writes, so partial-save errors are possible and should not be described as atomic.

Distinct controls include:

- Profile discoverability in local people search.
- Per-membership external discoverability, in addition to the community admin's discovery setting.
- **Separate** `preview_in_community_search` consent for real members before their offerings contribute to pre-approval community previews; defaults off.
- Optional contact method and an independent `share_with_connections` choice. Sharing is not automatic when a connection is accepted.
- A member promotion preference. The sample promotion logic checks this choice.

Turning external discovery off in the profile editor clears preview consent. Public-facing labels should never suggest that a member or business is verified without evidence.

Sources: [`src/app/actions/profile.ts`](../src/app/actions/profile.ts), [`src/components/profile/editor-sections.tsx`](../src/components/profile/editor-sections.tsx), [`src/lib/data/viewer.ts`](../src/lib/data/viewer.ts).

## 7. Local knowledge: ask, reply and solve

1. A member selects a community they belong to, writes a title, chooses a category and can add details.
2. Ask suggests similar visible past requests before posting; selecting an existing answer can avoid a duplicate.
3. The new request appears in the community feed. The action detects a recent identical submission to reduce accidental double taps.
4. Other members can reply with an answer, recommend a member or outside person, or offer their own help. An outside recommendation may include name, trade and area, not contact details.
5. Members can mark someone else's reply helpful; a person cannot vote on their own reply or vote twice.
6. Only the asker can mark the request solved, optionally select a reply as the solution, or reopen it. The selected solution cannot be deleted while it is the solution.
7. An author may edit their own request. Deletion is restricted once non-simulated replies exist, preserving other people's contributions.

Phone numbers and email addresses are rejected in requests and replies by application/database validation. Guest sample replies and sample helpful reactions are explicitly simulated. A shared request link presented to someone outside the community exposes only limited community/topic context, not the private request text or replies.

Sources: [`src/app/actions/requests.ts`](../src/app/actions/requests.ts), [`src/app/actions/participation.ts`](../src/app/actions/participation.ts), [`20261208000000_knowledge_hub.sql`](../supabase/migrations/20261208000000_knowledge_hub.sql).

## 8. Find: local search, promotions and community previews

The **All** search view is ordered:

1. People in the selected community who match.
2. Relevant local questions and answers.
3. An eligible, labelled sample Sponsored result, when one exists.
4. Across GRPLY community suggestions, when enabled and relevant.

People search considers names, headline, bio and visible, active provider offerings; it does not treat an interest as an offering. Knowledge search considers request title/body and visible replies. The app builds bounded word/synonym groups, while Postgres handles word forms and trigram-style matching. No private contact information is a search result. Search is scoped to the currently selected community, not silently all of the user's communities.

### Pre-approval community previews

The new [`search_discovery_communities`](../supabase/migrations/20261228000000_community_match_previews.sql) function returns community metadata and coarse `strong` or `partial` relevance. It does **not** return member names, profiles, counts or individual offering details. The UI shows a non-identifying placeholder, not a blurred copy of real profile data.

Eligibility includes source membership and discovery policy, destination opt-in, same sample/real realm, member/profile discovery choices, active externally visible service/skill/product offerings, and block/removal checks. Real members require separate preview consent; at least three distinct matching consenting members are required for a real community. Synthetic sample communities use a threshold of one. The function limits searches to 15 per minute and 150 per day per requester.

Matching uses normalized terms, selected synonyms, offering text and, for location-sensitive queries, locality checks. Community name/category helps order results. This is a **coarse relevance estimate**, not a percentage, not AI, and not a guarantee of matching availability after approval. Preview rules and synonyms differ from the approved matcher, which also requires the selected category; a preview can therefore fail to produce an unlockable match. A member may belong to multiple communities, so a matching offering can make multiple communities relevant.

**Privacy caveat:** thresholds and rate limits reduce, but do not eliminate, inference from repeated or carefully chosen queries. Do not claim anonymity or expose the feature to real communities without further privacy and abuse review.

Source: [`src/app/(app)/find/page.tsx`](<../src/app/(app)/find/page.tsx>), [`src/lib/search/query.ts`](../src/lib/search/query.ts), [`tests/db/phase-d-matching.test.mjs`](../tests/db/phase-d-matching.test.mjs).

## 9. Across GRPLY: approval, matching, unlock and connection

This is a distinct flow from joining a community. Admin approval **does not** grant access to its feed or full directory, does not create membership, and does not create a connection.

### Step A: request

From Find → Across GRPLY, the requester selects a destination community, enters a requirement, category, purpose and optional collaboration details. A suggested community link preselects that destination. The request belongs to the requester and records source/destination community, requirement and category. Input is validated and contact details are rejected.

The database checks authentication, source membership, destination availability, matching sample/real realm, and that the requester is not already in the destination. It prevents duplicate open requests and limits submissions to five per 24 hours. Destination admins see the requester and request context, **not the matched candidate list**.

Statuses are `pending`, `clarification_requested`, `approved_for_matching`, `invitation_offered`, `rejected`, `expired` and `revoked`. The destination admin can approve matching, ask for clarification, offer an invitation or reject. The requester can revise a clarification. An admin can revoke an active approval. A matching approval expires after seven days and is tied to the exact requester, source, destination, requirement and category.

### Step B: private candidate matching

Only a currently authorized request can invoke the private matcher. The matcher uses actual active `service`, `skill` or `product` offerings that are externally visible and in the approved category. It considers normalized requirement terms, synonyms and relevant service area/locality. It rechecks destination membership, discoverability, external consent, sample/real separation, blocks and removal barriers. It does not use a member's private requests, replies or WhatsApp messages as targeting data.

Before unlock, the requester can receive a match-availability boolean, not candidate identities. A separate **Network Familiarity** signal can return `some` for at least three, or `strong` for at least six, qualifying existing accepted relationships in the destination; below three it returns no signal. It is not a trust score and is distinct from provider matching.

### Step C: sample credits and disclosure

The existing credit mechanism is **simulated** and restricted to a qualifying synthetic sample requester and sample destination. Its default wallet starts at 100 simulated credits and the configured unlock price is 10. These are not money and have no cash value.

- No qualifying match means no debit.
- A valid existing unlock is reused without a second charge.
- Wallet, request and entitlement checks use database locking and balance checks to prevent double spending.
- The entitlement is tied to a request and expires after seven days; a valid approval and current candidate eligibility are still required.
- Revocation, expiry, consent withdrawal, blocking, removal or a candidate leaving can make results unavailable.
- Only after valid unlock are limited eligible profile/offer details returned. Contact information is not included.

**Critical demo limitation:** the seeded synthetic identities used by database tests are not a ready-made set of switchable guest login accounts. An ordinary guest is not automatically eligible for this sample unlock, and no real payment or real-user unlock is implemented.

### Step D: connection and contact

From an unlocked, still-eligible profile, the requester sends an individual connection request, optionally with a personal note. The server revalidates the original approval, entitlement, current candidate eligibility, blocks, removal barriers, rate limits and connection rules. A browser-supplied candidate ID alone is insufficient. Only the recipient can accept or decline; approval, matching and credit debit never auto-accept.

After acceptance, each person independently chooses whether to share their own WhatsApp, phone or email contact with accepted connections. `connection_contacts()` rechecks authorization and the owner's sharing setting. A WhatsApp action uses the ordinary `wa.me` click-to-chat format; no automated message or WhatsApp API integration exists.

Key source files: [`src/app/actions/discovery.ts`](../src/app/actions/discovery.ts), [`src/components/discovery/request-form.tsx`](../src/components/discovery/request-form.tsx), [`src/components/discovery/unlock-panel.tsx`](../src/components/discovery/unlock-panel.tsx), [`20261223000000_phase_c_discovery_requests.sql`](../supabase/migrations/20261223000000_phase_c_discovery_requests.sql), [`20261224000000_phase_d_private_matching.sql`](../supabase/migrations/20261224000000_phase_d_private_matching.sql), [`20261225000000_phase_e_demo_credit_unlock.sql`](../supabase/migrations/20261225000000_phase_e_demo_credit_unlock.sql), [`20261226000000_phase_f_discovery_connections.sql`](../supabase/migrations/20261226000000_phase_f_discovery_connections.sql).

## 10. Connection lifecycle and moderation

Connections use the existing `connection_requests` model, not a parallel discovery-specific model. A request can originate from a profile, a valid reply context, or an unlocked cross-community discovery result. The database validates the context rather than trusting hidden form fields.

- Only one live request exists per pair, including reverse requests.
- The recipient accepts or declines; the sender can withdraw a pending request.
- Notes are optional, limited to 280 characters and must not contain contact details.
- A decline creates a 30-day waiting period; the current rules also limit requests to the same person to three in 30 days and new requests to 20 per day.
- Either participant can remove an accepted connection. Contact access ends; the removed person has a directional 30-day cooldown. Removing is distinct from blocking.
- A block ends/cancels relevant connections and pending requests, removes contact access and prevents new requests. Unblocking does not restore an old connection.
- Cross-community interactions continue to expose limited authorized information rather than an unrestricted profile row.

### Reports, hiding and member removal

Signed-in members of real communities can report visible requests, replies or member profiles for configured reasons, subject to limits and validation. Guests and sample communities do not use the real moderation/reporting flow. The relevant community's admins can review reports without being shown the reporter's identity; timestamps are coarsened. Free-text notes can still identify a reporter if they include identifying information.

Admins can hide/unhide content, resolve/dismiss reports and remove ordinary members. Actions are logged. Removing a member revokes their membership and ends accepted connections/cancels pending requests with that community's members, including cross-community relationships. The removal barrier prevents finding or reconnecting through other routes and blocks rejoining via invite or direct insert. A later member joining the community also triggers checks against existing connections to removed members. Reinstatement is a restricted team/database operation, lifts only that community's barrier and does not restore previous connections.

The older [PILOT.md](./PILOT.md) still describes the later-join case as a known gap. The newer hardening migration and database tests implement that case; treat the old prose as stale and verify the actual deployed migration before relying on it.

Sources: [`src/app/actions/connections.ts`](../src/app/actions/connections.ts), [`src/lib/connections/rules.ts`](../src/lib/connections/rules.ts), [`20261216000000_pilot_safety.sql`](../supabase/migrations/20261216000000_pilot_safety.sql), [`20261226000100_phase_5b_removal_barrier_hardening.sql`](../supabase/migrations/20261226000100_phase_5b_removal_barrier_hardening.sql).

## 11. Demand Pulse and events

Demand Pulse provides aggregate topic information **within one community**. It counts eligible community requests, not private cross-community requests, replies or helpful votes. Categories are suppressed unless the relevant statistic has at least five distinct authors. Counts are bands rather than exact totals; supported windows are 7, 30 and 90 days. A separate open-request count must independently meet its threshold. Hidden/deleted requests and guest-authored demo requests do not count as real demand. Sample community data is labelled as sample.

Thresholding is not perfect anonymity: comparing time windows or repeated snapshots can still reveal coarse changes. Do not market Pulse as guaranteed anonymous or as cross-community commercial demand intelligence.

The application records events for some actions. Database logic classifies demo/sample activity separately. Simulated activity should never be counted as genuine user traction. There is no basis to claim that analytics, notifications or lead sales described in older strategy documents are fully implemented merely because event tables exist.

Source: [`20261215000000_demand_pulse.sql`](../supabase/migrations/20261215000000_demand_pulse.sql).

## 12. Experimental Community Business Promotions

**Product decision:** implemented experimental module; MVP inclusion is pending. No real-community exposure or deployment without approval.

### Business perspective

A signed-in non-guest can open `/business` using the existing GRPLY account; there is no separate business authentication system. The sample-only portal supports a business profile, campaign creation/editing, draft/submission, selected sample communities, and lifecycle actions. Campaign information includes content, service/product, category, targeting, dates, destination and optional creative/offer fields.

For each selected community there is a separate approval record. A community admin reviews the campaign. The database resets prior community approvals to pending after material campaign changes, so changed content must be reviewed again. Prohibited/inactive categories and authorization rules are enforced in the relevant validation, policies and functions.

### Member perspective and matching

An eligible promotion is labelled **Sponsored** and sample content is labelled **Sample**. The Home logic uses explicit member interest offerings (`kind = interest`) and/or configured community audience segments; it should not treat a member's services/skills/products as interests. Segment-based matching is community-level and can be broad, so it is not proof of an individual's personal interest. Find's sample sponsored placement additionally matches the search terms against promotion/business content.

Eligibility considers community approval, date/status, sample realm, category, member preference, dismissals and geographic configuration. The default frequency policy is two impressions per day, one per campaign per day, a five-organic-item minimum on Home and at most one promotion per Home visit; individual community configuration can differ. The database performs eligibility/count checks and the TypeScript Home selector applies its layout/frequency policy. Do not assume perfect behavior under all concurrency or display circumstances without further review.

Business analytics returns owner-scoped aggregate sample impressions/clicks per campaign/community, not individual viewer identities. Impression and click storage is sensitive despite aggregate UI. The `/promo/[id]/go` route records an eligible click and redirects to the configured destination.

Private community requests, replies, connections and WhatsApp messages are not intended as promotion-targeting inputs. The historical privacy/terms copy says there is no advertising, which conflicts with the existence of this experimental module; it must be reconciled by an approved product/legal decision before any real use, not silently rewritten as a compliance claim.

Sources: [`src/app/actions/promotions.ts`](../src/app/actions/promotions.ts), [`src/lib/data/promotions.ts`](../src/lib/data/promotions.ts), [`src/lib/promotions/matching.ts`](../src/lib/promotions/matching.ts), [`20261218000000_sample_only_business_prototype.sql`](../supabase/migrations/20261218000000_sample_only_business_prototype.sql), [`20261222000000_phase_a_unified_discovery.sql`](../supabase/migrations/20261222000000_phase_a_unified_discovery.sql).

## 13. Data model and authorization boundaries

### Main entities

| Entity | Purpose / sensitive boundary |
|---|---|
| `profiles` | Display identity, profile metadata and discoverability. |
| `profile_contacts` | User's own WhatsApp/phone/email and sharing switch; direct access is owner-restricted. Connections use the authorized contact RPC. |
| `communities`, `memberships` | Community metadata, sample flag, discovery policy, user membership, role and consent. |
| `offerings` | Services, skills, products and interests with visibility/active state. |
| `requests`, `replies`, `helpful_votes` | Community knowledge and participation; private to authorized community context. |
| `connection_requests`, `member_blocks` | Connection lifecycle, context and blocking. |
| `reports`, `moderation_actions`, private removal records | Reporting, admin actions and removal restrictions. |
| `community_join_requests`, private roster tables | Approval-only membership and sensitive admin roster data. |
| `community_discovery_requests` | Narrow discovery requests, statuses, review and expiry; requester/destination-admin access. |
| Private discovery wallets, ledger and entitlements | Simulated credit balance, debit history and request-specific unlocks. |
| Private sample catalog and preview-query records | Sample directory metadata and preview throttling. |
| Business, campaign, approval, preference, dismissal, impression and click tables | Experimental sample-only promotion workflow and analytics. |
| `events` | Product event records with demo classification; not a source of proof of real adoption. |

### Enforcement principles

1. Auth identifies the caller; RLS and grants restrict rows/columns. Server-side UI checks improve UX but must not be the only guard.
2. State-changing and sensitive read operations use purpose-specific database functions where appropriate. Security-definer functions require explicit caller checks, safe `search_path`, narrow execute grants and careful result shapes.
3. The `private` schema is not intended to be exposed through the public Data API. Do not expose it to make a demo work.
4. Do not call older RPCs merely because they exist: the newer migrations revoke legacy external-search access and add approval/unlock guards to cross-community connections.
5. Separate sample and real realms at the database layer, not just with UI badges. A sample business workspace is an experimental exception for signed-in users to work with sample-only records; this is not permission to expose sample member data as real data.
6. Never treat a claimed roster number, a sampled profile, a connection, an admin approval or a relevance label as independent identity verification.
7. Revalidate permission on every sensitive operation; cached search cards are not authorization tokens.

These are intended and tested controls, not a guarantee that every possible attack has been ruled out. Security and privacy need a dedicated review before a pilot.

## 14. Fictional sample ecosystem

The configured seed files create a fictional sample environment, including **40 sample communities** and structured member offerings across domains. The ecosystem tests check eight scenarios:

1. College projects → video editing.
2. Apartment resident → local plumber.
3. Startup founder → chartered accountant.
4. Restaurant → digital marketing.
5. Retail shop → website developer.
6. Farmer → produce logistics.
7. Property consultant → photography.
8. Food entrepreneur → packaging and wholesale supplies.

There are also sample businesses, campaigns, posts, replies and simulated events. Some sample people belong to more than one community. This data is for demonstration and tests, not evidence of real members, availability, market demand or verified providers. Exact database contents depend on which migrations and seeds were applied to the specific local instance.

Source: [`supabase/seed_ecosystem.sql`](../supabase/seed_ecosystem.sql), [`tests/db/demo-ecosystem.test.mjs`](../tests/db/demo-ecosystem.test.mjs).

## 15. Local development and validation

Requirements: Node.js `>=22.18`, npm and Docker for local Supabase. Use the repository's existing dependency manifest and lockfile. The configured local ports include Supabase API `54321`, Postgres `54322`, Studio `54323` and an email test interface on `54324`; the application has commonly been run at `http://localhost:3100`. Verify the active environment rather than assuming a process is running.

Typical Windows PowerShell development commands:

```powershell
npm run db:start
$env:PORT = '3100'; npm run dev
npm test
npm run typecheck
npm run lint
npm run build
```

Set the public Supabase URL, publishable key and site URL in the ignored local environment file using values from the local setup. SMTP credentials, if used, belong only in the ignored Supabase environment file. Do not paste credentials, tokens, private data or actual roster contents into a handover or chat.

**Do not run `npm run db:reset` casually:** it destroys/recreates local database data. Never reset or modify a hosted database without explicit authorization. Do not run deployment or hosted migrations as part of a demo or documentation task.

### Last recorded verification

The previous implementation turn recorded, against the then-current working tree:

- `npm test`: **60 unit + 257 database tests passed**, zero failures/skips.
- `npm run typecheck`: passed.
- `npm run build`: passed with Next.js Turbopack.
- `npm run lint`: zero errors and four warnings in an existing modernization runtime hook.
- Browser spot checks: demo searches at mobile and desktop widths; no horizontal overflow in those checks; choosing a community preselected the admin request form.

These are historical results from the preceding turn, not newly executed during this documentation task. They are not a complete multi-role end-to-end browser test or a hosted deployment validation. The last preview migration/function was applied to the confirmed **local** Supabase during that work; no claim is made about a hosted database.

Database tests cover, among other things, guest isolation, knowledge privacy, connection lifecycle and contacts, moderation/removal, discovery request boundaries, matching, simulated credits, cross-community connections, promotions, community joining and the sample ecosystem. Tests are evidence of the scenarios they cover, not proof that the system is vulnerability-free.

## 16. Known gaps, risks and next decisions

1. **Requested private guest sandbox is not implemented.** The desired experience is a session-only demo with switchable fictional member, destination admin, recipient and business roles. It must preserve per-demo isolation, approval and contact rules, clearly mark simulated actions, avoid real payments/messages, and define cleanup. Do not simply make guests admins of the shared sample dataset or bypass authorization.
2. **Real cross-community payment/unlock is not implemented.** Simulated credits work only under the synthetic-sample conditions described above. No real checkout, money, or verified payment flow exists.
3. **Pre-approval relevance is approximate.** Different preview and approved-match criteria can produce false positives or no later match. Synonym coverage is limited. Real preview consent, thresholding and rate limits do not eliminate inference; review before real use.
4. **Promotions remain experimental and sample-only.** MVP inclusion is undecided; do not deploy or expose to real communities. Reassess targeting, privacy, frequency behavior, approval changes and legal copy before any rollout.
5. **Roster matching is not identity verification.** The requester's number is self-entered and may match someone else's roster entry. Limit handling of phone numbers and perform a privacy/security review before real use.
6. **Legal/operations are incomplete.** Organization, privacy contact, date, retention, hosting details and minimum age are visible placeholders. Legal review, data request procedures, incident handling, retention/deletion policy and real-user consent need decisions. Do not invent details or claim compliance.
7. **Configuration and documentation can be stale.** `docs/SETUP.md` still mentions Mailpit and manual community creation even though the working tree has SMTP configuration and self-service creation. `docs/PILOT.md` contains the older later-join removal gap. The privacy notice's no-advertising statement conflicts with experimental promotion code. Treat the current code and founder-approved decisions separately from older documentation.
8. **Operational verification remains.** Confirm current local/hosted migration state, auth provider/SMTP configuration and all relevant browser journeys with appropriate isolated accounts before relying on them. Do not run destructive resets against shared data.
9. **No production-readiness claim.** Independent security review, real-world usability testing, performance/cost evaluation, accessibility checks, privacy/legal review and a founder-approved release decision are still needed.

## 17. Guidance for the next assistant

- Begin by reading the founder's latest request and project instructions, then inspect the worktree and relevant code. Preserve all existing uncommitted work.
- Explain whether you are describing **current behavior**, a **demo simulation**, a **historical design**, a **proposed change**, or an **unresolved risk**.
- Do not claim a user is verified, a payment occurred, an admin approved something or a message was sent when the system has only simulated it.
- Keep community membership approval, cross-community discovery approval, credit unlock and recipient connection acceptance as separate steps.
- Keep contact details, private community content and real/sample data behind their established database boundaries.
- Do not modify the original blueprint, README or historical objective merely to make documents agree; ask before changing product direction.
- Reuse existing helpers, components and database checks. Add targeted tests for changed behavior and test direct RPC attempts, not only UI controls.
- Never share secrets or actual personal/roster data with third-party tools. Never stage, commit, push, deploy, reset or apply hosted changes unless explicitly authorized.
