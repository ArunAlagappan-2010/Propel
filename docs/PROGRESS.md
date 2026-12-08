# Propel — Progress log

> A record of what's actually been built and verified, session by session. `docs/PLAN.md` is the
> forward-looking checklist against the 10 build phases; this file is the backward-looking "what
> happened and why." Newest entry on top.

---

## Session 2 — 2026-12-04

### Brand and landing
- New mark: the monoline "thrust P" (one pen weight; the stem breaks into thrust lines). Charcoal
  grainy theme with lavender accent and silver primary.
- Logo motion: strokes draw in order, then the wordmark slides in (header); the loading screen
  (`src/app/loading.tsx` and one per portal) keeps redrawing the mark. Both are still under
  reduced motion.
- Interactive 3D landing hero (`src/components/landing/trail-scene.tsx`): lavender trail, five
  clickable stops, a comet that flies to the selected stop, drag to turn, cursor lean. Runs through
  `Scene3D` with an SVG fallback; the stage buttons beside it are the accessible version.
  `Scene3D` now treats only 2G (not 3G) as a slow connection, because `effectiveType` reported
  "3g" on a fast desktop connection.

### Backend (migrations `portals_backend`, `admin_notifications_and_chat_realtime`)
- **Security fixes:** sign-up no longer trusts `role` from metadata (anyone could sign up as
  admin); team members can no longer update milestone status directly (they could self-approve);
  progress updates must belong to your own team's check-in.
- RPCs: `create_team_project` (project + notes + 5 milestones), `submit_milestone`,
  `decide_milestone`, `complete_project` (draft page + certificates), `public_profiles`
  (names without exposing DOB), public `get_public_project` / `list_public_projects` /
  `get_public_portfolio` / `verify_certificate`. Answer trigger marks questions answered.
  In-app notifications on submit/review/answer/complete/team ready. Private `project-files`
  storage bucket with team-access policies. Chat on Supabase Realtime.
- Verified in a rolled-back transaction: role escalation blocked, outsider can't read/submit,
  student can't self-approve, full approve → complete → publish → anon verify path works.

### Front end
- Shared `AppShell` (side nav, mobile tabs, notifications, log out); portals moved into
  `(portal)` route groups with role guards in `src/lib/auth/session.ts`.
- Student: Home (single next step from real state, this week, team pulse, trail), team space
  (chat with report button, board with keyboard move buttons, milestones + reviews, notes
  autosave, APA sources, files, check-ins with Meet links + did/next/stuck), Mentors (ask +
  office hours), Learn (Mux lessons, idea bank), Showcase (run order, abstract + slides),
  Portfolio (username, publish toggle, certificates).
- Mentor: Home (reviews, questions, stuck/missed-check-in alerts), My teams, Reviews,
  Questions (12h escalation, searchable Q&A library), Office hours.
- Admin: Overview (alerts, 24h-unanswered, reports queue), Team builder (scoring engine in
  `src/lib/team-builder/scoring.ts`, 3 options, keyboard-accessible editor with live warnings,
  confirm → teams/roles/mentor/projects/check-in time/notifications), Students, Mentors,
  Content, Showcases.
- Public: `/how-it-works`, `/projects`, `/projects/[slug]`, `/u/[username]`, `/showcase`,
  `/showcase/[cycle]`, `/certificates/[code]` (print to PDF), `/api/certificates/[code]`,
  PWA manifest.

### Not done yet
- Reminder/digest emails and Web Push (cron jobs), Tiptap rich notes (plain-text notes for now),
  Playwright e2e specs, seed script, remaining 3D scenes, full a11y/Lighthouse audit, Vercel deploy.
- Mentor and admin portals were checked by type-check, lint and the DB-level test, not yet
  clicked through in a browser (no mentor/admin accounts exist right now).

## Session 1 — 2026-12-04

### Setup & decisions
- Read `ARCHITECTURE.md`, `DESIGN.md`, and the build prompt; copied them into `docs/`.
- Ran the owner through the 8 OPEN DECISIONs (two rounds of `AskUserQuestion`); recorded every
  answer in `docs/DECISIONS.md`. Headlines: Google Meet links (not built-in video), report
  button added, quiet hours on by default, India/IST/10-week/12–20 defaults confirmed, parental
  consent built to spec but **explicitly not lawyer-reviewed** (owner's call — flagged as a
  standing risk), owner is first admin with admins as interim mentors until real mentors join,
  and a real logo (not a placeholder wordmark) requested.
- Wrote `docs/PLAN.md`: the 10 phases from `ARCHITECTURE.md` §17 as checklists with a shared
  phase gate.

### Phase 1 — Foundation
- Scaffolded Next.js 16 (App Router, TypeScript strict, Turbopack) directly into `X:\Propel`.
- Built the full DESIGN.md token system (`src/styles/tokens.css`, `src/app/globals.css`):
  7 greys + highlighter yellow, Bricolage Grotesque / Atkinson Hyperlegible Next / IBM Plex Mono,
  the 6px-control/10px-panel radius rule, light/dark via `prefers-color-scheme`.
- Installed shadcn/ui (Base UI flavor) primitives and remapped every semantic token (`--primary`,
  `--muted`, `--destructive`, etc.) onto the Propel palette instead of shadcn's defaults — audited
  the generated `button.tsx` by hand to confirm radii and hover states actually match the design.
- Designed the Propel logo from scratch: a mark built from the product's own "trail" motif (two
  done-stops + one highlighter stop), as an SVG component (`src/components/brand/`) plus a tile
  favicon/app-icon (`src/app/icon.svg`) — not a generic text wordmark.
- Wrote Supabase client/server/middleware wiring (`src/lib/supabase/`) against the current
  `@supabase/ssr` cookie contract (checked live via Context7, not from memory).
- Verified the whole system with Playwright screenshots in light **and** dark mode before moving
  on — caught and fixed a `--radius` aliasing gap (shadcn's internal `--radius-sm/md/lg/xl` scale
  wasn't wired to the design's two-radius rule) this way.

### Phase 2 — Accounts
- Found a **live Supabase project already existed** ("Propel", `kclsvflduzddaynrkhcn`,
  ap-south-1) — paused, with an empty schema from an earlier, superseded version of the product
  (1:1 mentor bookings + session scores, a public feed, private DMs — all things the current spec
  rules out by name). Restored it, confirmed with the owner before dropping anything, then
  replaced it with the real v3 schema: every table in `ARCHITECTURE.md` §15, RLS policies, and
  helper functions (`is_admin()`, `can_access_team()`, etc.).
- Ran the Supabase security/performance advisors against the live schema: fixed the one real
  issue (the cron-only `expire_stale_consents()` function was publicly callable — revoked),
  pinned `search_path` on two trigger functions, indexed every FK column RLS policies touch.
  Left the "SECURITY DEFINER is publicly callable" and "multiple permissive policies" warnings
  alone — they're either required (RLS helpers must be callable by `authenticated`) or a
  deliberate readability-over-micro-perf tradeoff, not real problems.
- Built signup (name/email/password/DOB) → age branch → parental consent (`request_parental_consent`
  / `decide_parental_consent` / `activate_adult_student` SECURITY DEFINER functions) → mentor
  apply → **real TOTP 2FA for admins** (QR enrollment + verify, using Supabase's actual MFA API,
  not a stub) → a route guard (`src/proxy.ts` — Next.js 16 renamed `middleware.ts` to `proxy.ts`
  mid-session; migrated via the official codemod pattern).
- **Verified every piece live**, not just by reading code:
  - Inserted test users directly via SQL to exercise `handle_new_user()` — confirmed it
    populates `profiles` correctly from signup metadata, defaulting to the conservative
    `consent_pending` status regardless of age.
  - Ran the full consent approve path (flips `profiles.status` to `active`) and decline path
    (deletes `auth.users`, confirmed every child row cascade-deleted) directly against the DB.
  - Logged in as a real admin user through the actual browser, let the 2FA page generate a QR
    and secret, **computed a valid 6-digit TOTP code myself** (wrote a ~20-line RFC 6238
    implementation — base32 decode + HMAC-SHA1 + dynamic truncation — since no authenticator app
    was available), and completed real verification.
  - Found and fixed a real bug this surfaced: reloading the 2FA enrollment page before finishing
    it would error "factor already exists" (Supabase doesn't let you re-enroll TOTP without
    clearing the abandoned attempt first) — added cleanup of unverified factors before each
    fresh enroll.
- Hit a genuine infra limitation: Supabase's **built-in** confirmation-email sender only
  delivers to the organization's own team-member addresses on the free tier without custom SMTP
  — every other signup fails with "Error sending confirmation email" before a session is even
  created. No tool available to flip "Confirm email" off programmatically — **needs the owner**,
  in the dashboard (Authentication → Sign In / Providers → Email).

### Phase 3 — Onboarding & cohorts
- Built the 4-screen onboarding profile (`/app/onboarding`) exactly as confirmed in
  `ARCHITECTURE.md` §6, each screen saving independently (true autosave-as-you-go, not one
  final submit at the end).
- Built the cohort lifecycle admin UI (`/admin/cohorts`): create a cohort, walk it forward one
  stage at a time (draft → enrolling → team_building → …), see live enrolment counts.
- Wired the "done" screen to auto-enrol the student in whichever cohort is currently
  `enrolling` (earliest start date), with a clean waitlist message when none is open.
- **Verified live, start to finish, through the actual rendered UI**: logged in as a test
  student, filled and submitted all 4 onboarding screens, confirmed every field landed correctly
  in `student_profiles` via SQL; logged in as a test admin, created a cohort, opened enrolment,
  watched the status label and action button update.
- Found and fixed a real Next.js 16 issue along the way: the `cacheComponents` experimental flag
  (on by default in new projects) flagged Supabase's internal token-expiry check
  (`Date.now()` deep inside `@supabase/ssr`) as an uncached dynamic read on every single
  auth-gated Server Component — effectively every page in this app. Since Propel is personalized
  end-to-end and gets zero benefit from static-by-default rendering, disabled the flag rather
  than fighting it page-by-page.
- Confirmed the whole thing still produces a clean production build (`npm run build`) after all
  of the above.

### Cleanup
- Every test user, test cohort, and test migration created purely for verification was deleted
  afterward — the live database is clean (0 users, 0 cohorts) and ready for real data.

### Where it stands
- Phases 1–3 done and verified live. Phases 4–10 (team builder, team space/chat, weekly rhythm,
  mentors portal, learn content, showcase/portfolio/certificates, PWA/3D/polish/deploy) not
  started.
- Two things blocked on the owner: Supabase's "Confirm email" setting (see above), and
  authorizing this session's Vercel access (team "propelofficial" exists; every SSO link
  generated so far expired unopened before the owner clicked it).
