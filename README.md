# Propel

A free platform where students do real research projects together in small, permanent teams,
guided by mentors, finishing with a public Showcase Day and a verified portfolio.

Read first: `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/DECISIONS.md`, `docs/PLAN.md`.

## Status

Phases 1–3 are built against a live Supabase project (not just written): foundation/design
system, accounts (signup, age branch, parental consent, mentor apply, admin TOTP 2FA, route
guard), and onboarding + cohorts (4-screen profile, cohort lifecycle, enrolment). Phases 4–10
(team builder, team space, weekly rhythm, mentors portal, learn, showcase/portfolio/certificates,
PWA/3D/polish/deploy) are not started. Two infra items need you before the next phase: Supabase's
"Confirm email" setting (or custom SMTP) for signup to work for non-team-member addresses, and
authorizing this session's Vercel access so deployment can happen. See `docs/PLAN.md` for the
full state.

## Running locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without a `.env.local`, the app renders fully but the Supabase
middleware no-ops (no session, no auth) — enough to work on design-system and layout changes.

## Configuring Supabase

1. Create a project at https://supabase.com, or run the local stack with the Supabase CLI
   (`npx supabase start` — requires Docker).
2. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Settings → API in the Supabase dashboard), plus
   `SUPABASE_SECRET_KEY` for server-only admin actions.
3. Link the CLI to your project and push the migrations in `supabase/migrations/`:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
4. Generate types to replace the placeholder at `src/lib/supabase/types.ts`:
   ```bash
   npx supabase gen types typescript --linked > src/lib/supabase/types.ts
   ```

### Sign-up emails

Supabase Auth sends the confirmation and password-reset emails; the app itself sends the
parent-approval email. Both need a sender that may write to anyone (Resend without a verified
domain only delivers to the Resend account owner, and sign-up then fails).

- **Authentication → Emails → SMTP settings**: a verified Resend domain, or a mailbox such as
  Gmail (`smtp.gmail.com`, port 465, with a Google app password).
- **Authentication → URL Configuration**: Site URL = the live address; Redirect URLs =
  `<live address>/**` and `http://localhost:3000/**`.
- **Authentication → Emails → Templates**, so links work in any browser:
  - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
  - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
- In the app's environment: the same mailbox as `SMTP_*`, or `RESEND_API_KEY` with
  `RESEND_FROM_EMAIL` on the verified domain.

### First admin

Admins can't sign up through the site. In Supabase, **Authentication → Users → Add user** (tick
"Auto Confirm User"), then set `role = 'admin'`, `status = 'active'` on that person's row in
`public.profiles`. They log in at `/admin/login` and set up two-factor login the first time.

Every permission is enforced in Postgres RLS (see the policies in
`supabase/migrations/`) — the app and middleware are convenience only, never the source of truth.

## Configuring the other services

These aren't wired into the app yet (later build phases — see `docs/PLAN.md`); `.env.example`
reserves the variable names so each phase just fills them in:

- **Google Meet links** (check-ins, office hours, Showcase Day): a Google service account with
  Calendar API access.
- **Mux** (skill lesson video): a Mux account's API token ID/secret.
- **Resend** (transactional email, weekly digest): a Resend API key and a verified from-address.
- **Web Push** (installable PWA notifications): a VAPID key pair (`npx web-push generate-vapid-keys`).

## Deploying

Target is Vercel (app) + Supabase cloud (database/auth/storage/realtime). Deployment steps will
be documented here once Phase 10 (`docs/PLAN.md`) sets up CI and the production project.

## Parental consent job

`vercel.json` runs `/api/cron/consents` once a day. It emails one reminder to a
parent who hasn't answered after 7 days, and deletes the account after 14 (never
sooner than 7 days after a reminder that really went out). It needs
`CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` and a working email provider in
Vercel, and the `close_remaining_gaps` migration in Supabase. Without an email
provider it does nothing.

## About us cards

The three cards are in `src/app/(public)/about/people.ts`. Photos go in
`public/team/`.

## Google Search

Public pages carry their own titles, descriptions and canonical addresses (`src/lib/seo.ts`), and `/sitemap.xml` lists them. Portals, log-in pages, certificates and portfolios ask not to be listed, because they name students.

To get listed:

1. In [Google Search Console](https://search.google.com/search-console), add the site as a **URL prefix** property and choose **HTML tag**.
2. Put only the tag's `content` value in Vercel as `GOOGLE_SITE_VERIFICATION`, redeploy, then click **Verify**.
3. Under **Sitemaps**, submit `sitemap.xml`.

## My projects

`/app/projects` and the team space's Files tab share `src/components/library`. Files go from the browser to the `project-files` bucket. Every save is a row in `file_versions` with its readable text, and the contribution shares compare those versions (`src/lib/library/contributions.ts`). `npm run dev` and `npm run build` first copy PDF.js's files to `public/pdfjs`.
