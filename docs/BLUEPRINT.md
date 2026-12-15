# GRPLY implementation blueprint

> Approved by the founder on 6 December 2026. This is the source of truth for scope and the build order.
> Precedence (from `CLAUDE.md`): latest founder decision → `CLAUDE.md` → this blueprint → `README.md` → `project_objective.md` → code.

**Labels:** **[MVP]** confirmed requirement · **[MVP+]** enhancement if time allows · **[Future]** long-term vision · **[Hypothesis]** unvalidated business idea.

## Product in one line

GRPLY is one connected network of **people, needs, communities and connections**. Its core is a single search ("Find") that returns, together, the neighbours who offer something, past answers, open requests and (with permission) people in other communities.

## Approved decisions

| Area | Decision |
|---|---|
| Segment | Bengaluru residential communities |
| Platform | Mobile-first responsive web app (Next.js + TypeScript, App Router) |
| Styling | Tailwind CSS with our own components; Radix primitives where useful |
| Backend | Supabase (Postgres, Auth, Storage), hosted on Vercel |
| Search | Postgres full-text search plus trigram matching (no AI) |
| Sign-in | Google, with an email link as fallback |
| Joining | Open joining through an invite link or code for the pilot |
| Outside recommendations | Contact details for people outside GRPLY may be shared inside the community, never through public or cross-community search |
| Cross-community discovery | Off by default; needs both the community's permission and the member's consent |
| Language | English-first |
| WhatsApp | Shareable links only; no API, no chat import |
| Payments and ads | None in the MVP |
| Demo access (decided 6 Dec 2026) | One-tap **guest demo**: a Supabase anonymous sign-in that can only join sample communities; guests never see each other |
| Development backend (decided 6 Dec 2026) | Local Supabase in Docker for building and testing; the hosted project uses the same migrations |
| Build priority (6 Dec 2026) | An "extreme prototype": compelling working experiences, realistic demo scenarios and polished UI, without production complexity the demo or pilot doesn't need |

## Navigation

`Home · Find · [+ Ask] · Community · Me`. On phones this is a bottom bar with Ask raised in the centre. Tablets get a compact left rail, desktops a full rail. Find is the only search.

**Approved for Phase 2 (7 Dec 2026):**
- **Community** opens on **Requests** (the knowledge feed), with **Members** and **About** (invite, QR, privacy) as tabs.
- **Home** stays personal: neighbours who need what you offer, interest matches, and the latest three requests.
- **Find** searches questions and answers (solved ones included). People, skills, services and products join it in Phase 3.
- **Ask** is the primary action and suggests similar earlier requests before posting, using database search (not AI).

## Feature scope

### Pillar A: requests and community knowledge [MVP]
- Join by invite link or code. A preview (name, locality, member count) shows before sign-in, with no content.
- Ask: one line, then category, then optional details. As you type, show **similar past requests** and **neighbours who offer this**.
- Thread with three reply kinds: *Answer*, *Recommend someone* (a member, or an outside person with optional phone), *I can help* (self-offer).
- Helpful votes (one per person, not on your own reply). The asker marks **solved** and picks the reply that helped.
- Share to WhatsApp with prefilled text. Link previews show only the community and category, never private text.
- Report content; admins can hide it.
- **Demand Pulse** [MVP]: top categories in the last 30 days with trend and answer rate, plus a *supply gap* (needs no member offers). A category shows only once it has 3 or more requests.

### Pillar B: profiles and discovery within a community [MVP]
- Gradual profile: name and photo, headline, bio, locality. Offerings are typed as *service, skill, product or interest*, with a note, a service area and visibility (`community`, `external` or `hidden`).
- Onboarding takes 3 short steps and only the first is required. Prompts at natural moments, e.g. after an "I can help" reply.
- Profile pages; people results in Find; **Connect** sends a request with an optional note. After it is accepted, each person's contact appears only if they chose to share it with connections. This is not chat.

### Pillar C: cross-community discovery
- [MVP] Data model, permissions and privacy toggles.
- [MVP+] A demo section in Find, "Beyond your community", shown with **sample communities only**.
- [Future] Discovering whole communities, and partnerships between them.

### Mutual-connection context
- [MVP] Real signals only: shared community, number of shared communities, shared interest, "Recommended by X" (labelled as an opinion), "Helped N neighbours" (counted from solved replies).
- [Future] "N mutual connections", once accepted connections exist. Never a trust score, and never "verified" without a real verification process.

### Not now
Chat or DMs, WhatsApp API or chat import, payments, advertising, AI recommendations, complex ranking, public access to private data, business dashboards, gamification, society management or billing.

### Hypotheses (not to be built yet)
City-level demand insights for providers, paid local listings, qualified leads, niche community partnerships.

## Privacy rules (enforced by row-level security; see `supabase/migrations`)
1. Community content (requests, replies, member list, profiles) is visible to members only.
2. Contact details live in `profile_contacts`, readable directly only by the owner. An accepted connection sees a contact only through `connection_contacts()`, and only when the owner switched on **"Share it with people I accept"** (off by default; Phase 3B). Every call re-checks the connection and any block.
2b. **Connection requests (Phase 3B).** Only to fellow members who appear in people search; never guests or sample people for real members; across communities only under rule 3 (Phase 4A). All changes go through database functions (no direct writes): the recipient accepts or declines, the sender withdraws while pending, one live request per pair in either direction (a reverse request is pointed to the existing one). Notes are optional, up to 280 characters, with no phone numbers or emails. After a decline, no new request to that person for 30 days; at most 3 requests to the same person per 30 days and 20 new requests a day. **Blocking** ends any request or connection both ways and stops new ones; the blocked person is never told, and sees the same "can't send a request right now" message as after a decline. Guest demo answers and sample incoming requests are marked simulated and never counted.
2c. **Removing, and connecting from a reply (Phase 3C).** Either person can **remove** a connection without blocking: the row becomes `removed` with who and when, contact access ends at once, and the removed person can't ask the remover again for 30 days (the remover can ask any time). Removal never creates or undoes a block, and unblocking never restores a connection. **Only the person who asked a request** can connect from its replies, keeping the **request and reply** as context; the database accepts that context only if the sender wrote the request, the reply belongs to it, and the person asked wrote the reply or is the GRPLY member it recommends (never an outside name). **"Why connect?"** on profiles lists only facts the viewer is allowed to see (replies, recommendations or solutions on each other's requests, an offering matching their open request); shared communities stay as profile chips. No mutual connections, counts or scores.
3. Cross-community (Phase 4A): the community has `discovery_policy = 'opted_in'` (set by its admin, off by default) **and** the member has `discoverable_externally = true` (their own choice, off by default) **and** they show in people search; only offerings with `visibility = 'external'` are shown. **Reciprocity:** only members of a community that itself takes part can search other communities. Outsiders get a limited card through `search_people_external()`: first name and initial, photo, offerings for other communities, and the community name only if its admin allows it; never headline, bio, interests, requests, replies or contact. Blocked people never appear; sample and real communities never meet. **Requests across communities** need both communities and both people to have said yes (same realm) and the person asked to show an offering to other communities; they pass every 2b rule and are recorded as `scope = 'cross_community'`. **Across communities, neither side ever sees the other's profile row** (surname, headline, bio, locality), pending or accepted: both see only the card (first name and initial, photo, via `connection_people()`, which ends 30 days after a request ends and at once with a block) and the offerings marked for other communities (while pending or connected). Contact still needs an accepted connection and the owner's sharing switch. Connections made inside a community (`scope = 'community'`) keep opening the full profile, as before.
4. **No personal contact details in posts** (approved 7 Dec 2026). Outside recommendations show only name, trade and general area, and the database rejects phone numbers and emails in requests and replies. Contact happens through a connection (Phase 3) or by asking the recommender.
4b. **Demo activity is never counted as traction.** The database flags every event as demo or real (guests and sample communities count as demo), and marks simulated demo replies and votes. Pilot metrics use real-member events only.
4b-2. **Participation rules (Phase 2C).** No replying to your own request. Helpful votes are one per person and never on your own reply. Only the asker can mark solved (naming the reply that helped, or "sorted another way") or reopen. The reply chosen as the solution can't be deleted. **"Helped N neighbours"** counts the distinct askers whose request was solved by that person's reply. Simulated demo replies never count.
4b-3. **Solo demo responses.** When a guest asks in a sample community, the sample neighbour whose offering best fits gives one reply labelled "Simulated demo reply". When a guest replies to a sample request, the sample asker's "helpful" is labelled "Simulated demo reaction". These are stored as simulated, only that guest sees them, and their events are demo-only.
4c. A request can be deleted only while it has no replies from neighbours (a simulated demo reply doesn't count). After that, the asker can mark it solved or reopen it, so neighbours' answers are kept.
4d. A shared request link shows non-members only the community name and the topic: never the title, the text or the replies.
5. **Demand Pulse (Phase 4B)** shows aggregates only, to members of that community only, through `demand_pulse()`: never titles, descriptions, links, names, photos, replies or contacts, and never across communities. A topic (the existing request categories) appears only when **at least 5 distinct authors** contributed to that exact statistic in the period (all requests; open requests separately), enforced in the database; below that it is simply absent (no row, rank gap or total). Counts are **bands** (5–9, 10–19, 20–49, 50–99, 100+) and only three fixed windows exist (7, 30, 90 days). **Residual risk:** this limits but does not eliminate what comparing periods can reveal. A topic shown for 90 days but not for 30 tells a member that fewer than five different people asked about it in the last 30 days, and a band changing between periods shows a rough difference. The Pulse never returns titles, authors or exact counts. Counted: requests created in the window, not hidden, by signed-up people; not counted: replies, helpful votes, deleted or hidden requests, guests' demo requests, and requests whose author account is gone. Status is today's (a reopened request is open again). **"Keeps coming up"** means the topic meets the threshold over the last 90 days and was asked about in each of the three 30-day blocks; nothing is called a trend. Sample communities' Pulse comes from sample people's requests only and is labelled "Sample insight"; real communities are never seeded. (This replaces the earlier "from 3 requests up".)
5b. **Reports and moderation (Phase 5B).** Signed-up members (never guests, never in sample communities) can report a request, a reply or a member profile they can see, with one of six reasons and an optional note (500 characters, no phone numbers or emails); not their own, profiles only within a shared community, one open report per reporter and target, 10 a day. Anything they can't see reads exactly like something that doesn't exist. Nobody reads the `reports` table directly: admins of that real community read reports through `community_reports()`, which **never returns the reporter**, gives only coarse India-time labels (Today / Yesterday / This week / Earlier) instead of timestamps, and orders reports by things unrelated to when they were sent; the team can see the reporter only with database-level access. Admins can hide or unhide requests and replies, resolve or dismiss reports, and remove ordinary members (never another admin, never themselves), only through database functions; every action is logged in `moderation_actions`, which admins read only through `community_moderation_log()` (coarse times; no direct table access). Admins list everything hidden in their community, in full, through `community_hidden_content()`, and can unhide it from there. Removing a member ends their accepted connections and cancels pending requests (both directions) with that community's current members, logged as `end_connections`; while the removal stands, `private.removal_barrier()` stops them and that community's members finding each other across communities or sending/accepting connection requests by any route. Reinstatement lifts the barrier for that community only and restores nothing. Members can delete only their own membership (leaving). A removed member can't rejoin with any invite code until the team runs `private.reinstate_member()` from the database console. **Hidden** requests and replies are out of the feed, search, Ask suggestions, reply counts, "Why connect?", "Helped N" and the Demand Pulse for everyone; the author and the community's admins can still open a hidden request by its link (with a "Hidden by a community admin" notice), and a hidden reply is visible only to its author (never in threads, even for admins: they review it in the Hidden content list).
6. Sample communities never mix with real ones, in search or in connections.
7. Leaving a community hides you there. Deleting your account removes your profile and offerings, and anonymises your posts.

## Sample data
Real pilot users never see sample data. Sample communities are flagged `is_sample` and are fictional (`supabase/seed.sql`: *Banyan Grove Apartments*, *Bengaluru Two-Wheeler Exchange*, *Weekend Shutterbugs*, 15 sample people). Only guests in the demo see them. Every sample card carries a **Sample** badge, and sample people cannot be contacted.

## Phases

| Phase | Delivers |
|---|---|
| 0 · Foundation | Project setup, design system and style tile, app shell, Supabase auth, schema with row-level security and tests |
| 1 · Join and profile | Invite link, code and QR; join preview; onboarding; profile; privacy settings; community switcher |
| 2 · Requests | Ask with suggestions; feed; thread; reply kinds; helpful votes; solved; share; report |
| 3 · Find and connect | Unified search; people cards; profiles; connection requests; contact reveal |
| 4 · Pulse and pilot readiness | Demand Pulse; in-app notifications; feedback button; event logging; admin basics → **start the pilot** |
| 5 · Network demo | Cross-community demo with sample communities; Demo mode; context chips |
| 6 · Polish and evidence | Fixes from pilot feedback, QA, demo script, metrics summary |

## Pilot plan (summary)
1–2 Bengaluru societies, each with a champion. Before launch, members post 15–20 real recommendations themselves (nothing is scraped from WhatsApp). Launch through the society's WhatsApp group and a QR poster. Measure from `events`: join rate, profiles with offerings, requests per week, % answered within 24h, time to first reply, searches leading to a profile, connections accepted, shares, and 7-day return. Collect feedback with a prompt when a request is solved, a feedback button and 6–8 interviews. Keep a weekly "we heard → we changed" log for the evaluation.
