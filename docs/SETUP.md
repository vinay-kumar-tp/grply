# Setting up GRPLY

## Run it locally (recommended: with a local Supabase)

Needs Docker running. The first `db:start` downloads the Supabase images (a few GB).

```bash
npm install
npm run db:start             # local Supabase: applies migrations and supabase/seed.sql (sample data)
npm run dev                  # http://localhost:3000, or set PORT
```

`db:start` prints the local API URL and a **publishable key**. Put them in `.env.local`, which git ignores:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   # from db:start
NEXT_PUBLIC_SITE_URL=http://localhost:3100                # match the port you run on
```

`supabase/config.jsonc` expects the app on **port 3100** (port 3000 is often taken), so run `PORT=3100 npm run dev`, or change `site_url` there. Local sign-in emails don't leave your machine: open **Mailpit** at http://127.0.0.1:54324 to click the link. Supabase Studio is at http://127.0.0.1:54323.

Without Supabase keys the app still runs. Signed-in screens explain that the backend isn't connected.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run db:start` / `db:stop` | Start or stop local Supabase in Docker |
| `npm run db:reset` | Rebuild the local database from migrations and the seed (deletes local data) |
| `npm run db:types` | Regenerate `src/lib/supabase/database.types.ts` after a schema change |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run test:unit` | Unit tests (redirect safety) |
| `npm run test:db` | Applies every migration to an in-memory Postgres and tests the row-level security rules (no Docker needed) |
| `npm test` | Both test suites |
| `npm run build` | Production build |
| `npm run check` | Typecheck, lint, tests and build, in order |

Tests need Node 22.18 or newer, because they import TypeScript files directly.

Useful pages: `/` (landing), `/j/BANYANDEMO` (the demo invite), `/home`, `/community`, `/me`, `/sign-in`, and `/design` (the style tile, hidden from search engines).

## The guest demo

"Try the demo" opens `/j/BANYANDEMO`, signs the visitor in as a temporary **guest** (Supabase anonymous sign-in) and joins them to *Banyan Grove Apartments*, a fictional sample society seeded from `supabase/seed.sql`.

The rules are enforced in SQL and tested in `tests/db/guest-demo.test.mjs`:
- Guests can only join sample communities; real accounts can only join real ones.
- Guests never see other guests, so every judge or tester gets a clean run.
- Every sample person and community carries a **Sample** badge, and sample people can't be contacted.

### Private guest community creation

This optional showcase feature is **off by default** and is intended only for a separate, fictional demo project.
After applying the private guest communities migration to that project, a database administrator can enable it with:

```sql
update private.demo_settings set guest_community_creation = true where id = true;
```

Set `GRPLY_PRIVATE_DEMO=true` on the demo application and redeploy. Leave both settings disabled on real-user
projects. Anonymous sign-ins must be enabled. Guests can create up to three private demo communities, but cannot
invite other people into them or use them for cross-community discovery. The other admin, business and multi-role
workflows are not implemented for this private demo.

Exiting or restarting the guest demo deletes the guest's private demo communities and their contents. Closing a
browser without exiting does not automatically delete them. Guest accounts and other demo activity can also remain
in the database. Use fictional details only and arrange retention and cleanup before sharing the demo widely. This
is not a production-ready or fully session-only sandbox.

---

## Hosted project (for real users and the pilot)

### 1. Create the Supabase project
1. Create a project at supabase.com, choosing the **Mumbai (ap-south-1)** region for Indian users.
2. **Project Settings → API**: copy the **Project URL** and the **publishable key** into `.env.local` (and into Vercel later).
3. Never put the **service-role / secret** key in this app or in any `NEXT_PUBLIC_` variable.

### 2. Apply the database schema and the demo data
- **Supabase CLI (recommended):** link the intended project with `npx supabase link --project-ref <ref>`.
  Preview with `npx supabase db push --remote --dry-run --skip-vault`, verify the project and migration list,
  then apply with `npx supabase db push --remote --skip-vault`. Without `--remote`, the current CLI targets local.
- **Or the SQL editor:** run every file in `supabase/migrations/` **in filename order**.

Then, for the guest demo, run `supabase/seed.sql` once in the SQL editor. It only creates fictional sample communities and people. Running it twice duplicates the sample offerings.

### 3. Auth URLs
**Authentication → URL Configuration**
- Site URL: your Vercel URL (or `http://localhost:3100` while testing).
- Redirect URLs: `http://localhost:3100/auth/callback` and `https://<your-vercel-domain>/auth/callback`.

### 4. Google sign-in
1. In Google Cloud Console, create a project and set up the **OAuth consent screen** (External; app name GRPLY; your support email).
2. **Credentials → Create OAuth client ID → Web application.**
   - Authorized JavaScript origins: `http://localhost:3100` and your Vercel URL.
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`. This one is shown on Supabase's Google provider page.
3. In Supabase, open **Authentication → Providers → Google**, turn it on, and paste the Client ID and Client Secret. The secret is stored in Supabase, never in this repo or in chat.
4. While the consent screen is in **Testing**, only the test users you list can sign in. Before the pilot, set it to **In production**. GRPLY only asks for name, email and photo, so Google doesn't require app verification for that.

### 5. Email links (required)
1. **Authentication → Email Templates → Magic Link.** Use the body of `supabase/templates/magic_link.html` (the local stack already does). Its link is:
   ```html
   <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Sign in to GRPLY</a>
   ```
   This works even when someone opens the email in a different browser (Gmail's in-app browser, for example). `{{ .RedirectTo }}` is our `/auth/callback?next=…` address, which is why it continues with `&`.
2. Supabase's built-in email sender is heavily rate-limited. Before the pilot, set up custom SMTP under **Authentication → SMTP** (Resend or Brevo, for example).

### 6. Guest demo: anonymous sign-ins
**Authentication → Sign In / Providers → Allow anonymous sign-ins: on.** This powers "Try the demo". It's safe because guests can only join sample communities and are invisible to everyone else.

**Before a judging session, raise the guest limit.** Supabase allows 30 anonymous sign-ins per hour **per IP address** by default, and everyone on the venue's Wi-Fi shares one IP. Set **Authentication → Rate Limits → anonymous sign-ins** to about 100 per hour (the local stack already uses 100). Consider turning on CAPTCHA (Authentication → Attack Protection) only if you share the demo link publicly.

### 7. Settings to double-check
- **Project Settings → Data API → Exposed schemas:** only `public` (and `graphql_public`). The policy helpers live in `private` on purpose, so they can't be called through the API.
- **Table Editor:** every table should show "RLS enabled".
- Set `NEXT_PUBLIC_SITE_URL` in production. Sign-in links and invite links are built from it.

### 8. Deploy to Vercel
Import the repository, add the three `NEXT_PUBLIC_*` variables (with `NEXT_PUBLIC_SITE_URL` set to the Vercel URL), and deploy. Add that URL to the Supabase redirect URLs and the Google origins.

## Creating a pilot community (until self-serve creation exists)
In the Supabase SQL editor:

```sql
insert into public.communities (slug, name, locality, description)
values ('my-society', 'My Society', 'Koramangala', 'Residents of My Society')
returning id, invite_code;   -- share https://<site>/j/<invite_code>

-- After the admin has signed in once:
insert into public.memberships (community_id, user_id, role)
values ('<community id>', '<admin user id from auth.users>', 'admin');
```

## Notes for future migrations
- New tables must `enable row level security` and grant only what they need. Supabase grants every new table to `anon` and `authenticated` by default.
- Add tests in `tests/db/` for every new policy, including how it treats guests.
- Run `npm run db:reset` and `npm run db:types` after changing the schema.
