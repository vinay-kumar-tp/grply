# Setting up GRPLY

## Run it locally

```bash
npm install
cp .env.example .env.local   # then fill in the values (see below)
npm run dev                  # http://localhost:3000
```

Without Supabase keys the app still runs. Sign-in shows a "not connected yet" message instead of failing.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run test:unit` | Unit tests (redirect safety) |
| `npm run test:db` | Applies every migration to an in-memory Postgres and tests the row-level security rules |
| `npm test` | Both test suites |
| `npm run build` | Production build |
| `npm run check` | All of the above, in order |

Tests need Node 22.18 or newer, because they import TypeScript files directly.

Useful pages: `/` (landing), `/home`, `/find`, `/ask`, `/community`, `/me`, `/sign-in`, and `/design` (the style tile, hidden from search engines).

## 1. Create the Supabase project
1. Create a project at supabase.com, choosing the **Mumbai (ap-south-1)** region for Indian users.
2. **Project Settings → API**: copy the **Project URL** and the **publishable key** into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Never put the **service-role / secret** key in this app or in any `NEXT_PUBLIC_` variable.

## 2. Apply the database schema
Pick one:
- **SQL editor:** paste `supabase/migrations/20261206000000_foundation.sql` and run it.
- **Supabase CLI:** `npx supabase link --project-ref <ref>` then `npx supabase db push`.

## 3. Auth URLs
**Authentication → URL Configuration**
- Site URL: `http://localhost:3000` for now, and your Vercel URL once deployed.
- Redirect URLs: add `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback`.

## 4. Google sign-in
1. In Google Cloud Console, create a project and set up the **OAuth consent screen** (External; app name GRPLY; your support email).
2. **Credentials → Create OAuth client ID → Web application.**
   - Authorized JavaScript origins: `http://localhost:3000` and your Vercel URL.
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`. This one is shown on Supabase's Google provider page.
3. In Supabase, open **Authentication → Providers → Google**, turn it on, and paste the Client ID and Client Secret. The secret is stored in Supabase, never in this repo or in chat.
4. While the Google consent screen is in **Testing**, only the test users you list can sign in. Before the pilot, set it to **In production**. GRPLY only asks for name, email and photo, so Google doesn't require app verification for that.

## 5. Email links (required)
1. **Authentication → Email Templates → Magic Link.** Change the link to the one below, so it works even when someone opens the email in a different browser (Gmail's in-app browser, for example):
   ```html
   <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Sign in to GRPLY</a>
   ```
   `{{ .RedirectTo }}` is our `/auth/callback?next=…` address, which is why it continues with `&`.
2. Supabase's built-in email sender is heavily rate-limited. Before the pilot, set up custom SMTP under **Authentication → SMTP** (Resend or Brevo, for example).

## 5b. Settings to double-check on the real project
- **Authentication → Sign In / Providers:** leave **anonymous sign-ins off**. The privacy rules assume every signed-in user is a real person.
- **Project Settings → Data API → Exposed schemas:** only `public` (and `graphql_public`). The policy helpers live in `private` on purpose, so they can't be called through the API.
- **Table Editor:** every table should show "RLS enabled".
- Set `NEXT_PUBLIC_SITE_URL` in production. Sign-in links are built from it.

## 6. Deploy to Vercel
Import the repository, add the three `NEXT_PUBLIC_*` variables (with `NEXT_PUBLIC_SITE_URL` set to the Vercel URL), and deploy. Add that URL to both the Supabase redirect URLs and the Google origins.

## Creating a pilot community (until self-serve creation exists)
In the Supabase SQL editor, which runs as the service role:

```sql
insert into public.communities (slug, name, locality, description)
values ('banyan-grove', 'Banyan Grove Apartments', 'Jayanagar', 'Residents of Banyan Grove')
returning id, invite_code;

-- After the admin has signed in once:
insert into public.memberships (community_id, user_id, role)
values ('<community id>', '<admin user id from auth.users>', 'admin');
```

## Notes for future migrations
- New tables must `enable row level security` and grant only what they need. Supabase grants every new table to `anon` and `authenticated` by default.
- Add tests to `tests/db/rls.test.mjs` for every new policy.
