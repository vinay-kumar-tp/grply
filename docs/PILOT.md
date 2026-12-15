# Running the GRPLY pilot

Operational notes for the team. Nothing here is shown to residents.

## Before inviting residents: founder decisions still open

These appear on `/privacy` and `/terms` as visible placeholders until decided. Nothing has been invented for them.

| Decision | Where it shows | How to set it |
| --- | --- | --- |
| Organisation name (who runs GRPLY) | Both pages, under the title | `TBC.organisation` in `src/components/legal/legal-page.tsx` |
| Contact for data and privacy requests (an email or number the team really monitors) | "Contact the GRPLY team" box on both pages | `NEXT_PUBLIC_PRIVACY_CONTACT` (see `.env.example`) |
| "Last updated" date | Both pages | `TBC.updated` |
| How long information is kept after the pilot | Privacy notice, "Where your information is kept" | `TBC.retention` |
| Hosting region and providers | Same section | `TBC.hosting` (confirm once the hosted project exists) |
| Minimum age to use GRPLY | Terms, "Who can use GRPLY" | `TBC.minimumAge` |
| Promise to tell members before notice or terms changes take effect | Both pages | Already worded; remove if you don't want to commit to it |

The pages describe how GRPLY works today. They make no legal-compliance claims. Have them reviewed if you need legal certainty.

## Data requests (access, correction, deletion)

Residents use the contact above. Until there is self-service:

- **Access:** export their rows from `profiles`, `offerings`, `profile_contacts`, `memberships`, `requests`, `replies`, `helpful_votes` and `connection_requests` in the Supabase SQL editor.
- **Correction:** most fields are editable by the resident on Me; fix anything else in the SQL editor.
- **Deletion:** delete the user in **Authentication → Users**. Their profile, offerings and contact details are removed; requests and replies stay for the community without their name.
- Confirm it's really them (reply from the email address on the account) before acting.

## Moderation

- Members report requests, replies and profiles. Community admins review them at **Community › About › Reports** (`/community/reports`).
- Admins see the reason, the optional note and what was reported, **never who reported it**. Report times show only as Today / Yesterday / This week / Earlier (India time), and reports are listed most-reported first, never by when they were sent, so timing can't point to a reporter. The report form asks members not to include anything that identifies them. Notes are free text, though: a reporter can still give themselves away by what they write. If the team genuinely needs the reporter (for example, a threat), look it up in the SQL editor:
  ```sql
  select reporter_id, created_at from public.reports where id = '<report id>';
  ```
  Treat it as confidential.
- Admins can hide and unhide requests and replies, resolve or dismiss reports, and remove ordinary members. They can't remove other admins; that needs the team.
- **Hidden content** tab on the Reports page lists everything hidden in the community, in full, whether or not it was reported, with an Unhide button. Hidden replies never appear in request threads, even for admins, so this is where to review them.
- Every admin action is listed under "Recent actions" on the Reports page, with the same coarse times (`public.community_moderation_log()`; the `moderation_actions` table itself, with precise times, is readable only from the database console).

### What removing a member does

- They lose access to the community at once and can't rejoin with any invite code.
- Their accepted connections with that community's current members end, and pending requests either way are cancelled, so shared contact details stop at once. This includes members they also know from another community. Recorded as "ended a removed member's connections here" in Recent actions.
- While the removal stands, they and that community's members can't find each other in cross-community search or send or accept a connection request, by any route.
- Connections with people outside that community are untouched.
- Known gap: if someone already connected to them joins that community later, that existing connection isn't ended automatically (new requests between them are still refused).

### Restoring a removed member (team only)

A removed member can't rejoin with any invite code. If they should be allowed back, run in the SQL editor:

```sql
select private.reinstate_member('<community id>', '<user id>');
```

This only works from the database console. Signed-in users and the API can't call it. Afterwards the person rejoins with the invite link as usual. It lifts the barrier for that community only, and restores no connections: people reconnect through normal requests.

### Making someone an admin (team only)

```sql
update public.memberships set role = 'admin'
where community_id = '<community id>' and user_id = '<user id>';
```
