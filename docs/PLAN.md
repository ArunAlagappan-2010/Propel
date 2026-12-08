# Propel — Build plan

> Derived from `ARCHITECTURE.md` §17 and the decisions in `DECISIONS.md`. Each phase ends with
> the same gate (below) and requires the owner's explicit "approved" before the next phase starts.

**Phase gate (every phase, no exceptions):**
- [ ] Migrations applied; RLS policies written for every new table; pgTAP tests for every RLS rule touched, passing
- [ ] Unit tests (Vitest) for new logic, passing
- [ ] Playwright e2e spec(s) for this phase's flows, passing
- [ ] Screenshots on desktop + mobile, light + dark mode, checked against DESIGN.md
- [ ] `docs/ARCHITECTURE.md` / `docs/DESIGN.md` updated if anything changed
- [ ] Demo + summary shown to owner
- [ ] Owner says "approved" before next phase begins

---

## Phase 1 — Foundation
- [x] Next.js App Router + TypeScript (strict) project scaffolded
- [x] Tailwind configured with DESIGN.md tokens (`src/styles/tokens.css`): 7 greys + highlighter yellow, Bricolage Grotesque / Atkinson Hyperlegible Next / IBM Plex Mono, spacing & radius scale — no hard-coded values in components
- [x] shadcn/ui primitives (button, input, label, avatar, badge, dialog, separator, dropdown-menu, sonner) installed and restyled to DESIGN.md via token remapping (no default look)
- [x] Supabase client/server/middleware wiring written (`src/lib/supabase/`) — **not yet connected to a live project**, see below
- [x] Core roles enum + `profiles` table + `audit_log` table + RLS skeleton (`supabase/migrations/20261204073622_core_roles_profiles_audit_log.sql`)
- [x] Propel logo designed: symbol + wordmark lockup, monochrome + highlighter accent, Bricolage Grotesque, favicon/app-icon (`src/components/brand/`, `src/app/icon.svg`)
- [x] `.env.example` written (Supabase, Google OAuth/Meet, Mux, Resend, Web Push, cron secret)

**Resolved:** a live Supabase project existed already (org "Propel", project "Propel",
`kclsvflduzddaynrkhcn`, ap-south-1 — matches the India/IST decision). It held an empty, superseded
pre-"cohort model" schema (1:1 mentor bookings, a public feed, private DMs — all explicitly
ruled out by the current docs); with the owner's confirmation it was dropped and replaced. All
migrations below are applied to this live project, not just written. Advisors reviewed:
`expire_stale_consents()` (the only genuinely cron-only RPC) had its public grant revoked; FK
columns used by RLS policies are indexed; the remaining "SECURITY DEFINER is publicly callable"
and "multiple permissive policies" warnings are expected (RLS helper functions *must* be
callable by `authenticated`) or an accepted readability-over-micro-perf tradeoff — not fixed.

## Phase 2 — Accounts
- [x] Signup: name, email, password, date of birth (`(auth)/signup`) — Google OAuth not wired (no client ID yet, see .env.example)
- [x] Age branch: 18+ → `activate_adult_student()` RPC flips to active; under-18 → `(auth)/signup/parent-email` → `request_parental_consent()` RPC → email via `lib/services/email.ts` (falls back to a console log until `RESEND_API_KEY` is set)
- [x] `/consent-pending` status page + resend; `(public)/consent/[token]` public approve/decline page backed by `decide_parental_consent()` (approve → active; decline → cascading-deletes the student via `auth.users`); `expire_stale_consents()` written for the 7-day reminder / 14-day delete job, not yet wired to a cron trigger (Phase 6/10)
- [x] Mentor apply flow (`/mentor/apply`) + admin approval queue (DB side — `mentor_profiles.status`; no admin UI screen yet, that's Phase 7's "Mentors" admin page)
- [x] Admin TOTP 2FA (`/admin/2fa`) — real enrollment (QR + manual secret) and verify, tested end-to-end with a computed RFC 6238 code, not mocked
- [x] Route guard (`src/proxy.ts` — Next.js 16 renamed `middleware.ts`): public/auth/role checks, 404 for wrong-role `/admin/*`, redirect-to-own-home for wrong-role `/app|/mentor`; consent-pending/onboarding-incomplete/mentor-not-approved/admin-no-2fa handled by `resolvePostLoginDestination()` + each page's own check (defense in depth)
- [x] RLS: parental_consents has no client insert/update policy (system-only via the two SECURITY DEFINER functions above); profiles readable/writable per the §15 table

**Verified live** (via direct SQL + full browser walkthroughs, not just code review): the
`handle_new_user()` trigger populates `profiles` correctly from signup metadata; the consent
approve path flips `profiles.status` to `active`; the consent decline path deletes the
`auth.users` row and cascades through every child table; admin 2FA enrollment + verify works
with a real TOTP code. **Known gap:** Supabase's own built-in confirmation-email sender only
delivers to the org's own team-member addresses on this project's current (free-tier, no custom
SMTP) settings — any other signup fails with "Error sending confirmation email" before a session
is even created. Fix is one of: turn off "Confirm email" in Supabase Dashboard → Authentication →
Sign In / Providers → Email (matches ARCHITECTURE.md §5's flow, which has no separate
email-verification step), or configure custom SMTP (e.g. point it at Resend). I don't have a tool
that can flip this setting — it needs you, in the dashboard.

## Phase 3 — Onboarding & cohorts
- [x] 4-screen onboarding profile (`/app/onboarding`, exactly as confirmed in ARCHITECTURE.md §6), each screen upserts `student_profiles` independently (autosave-as-you-go, not one final submit) — tested end-to-end through the real UI
- [x] Cohort model: draft → enrolling → team_building → active → showcase → completed (DB enum + admin buttons walk it forward one stage at a time)
- [x] Admin: create cohort (`/admin/cohorts`), open/close enrolment — tested live (created a cohort, opened enrolment, watched the status and button update)
- [x] Student enrolment + waitlist (finishing setup joins the earliest `enrolling` cohort automatically and goes straight to Home; `/app/onboarding/done` shows the waitlist message when no cohort is open)

**Not built in Phase 3** (out of its stated scope, left for their named phases): the team-builder
suggestion engine (Phase 4), and an admin "Students" list/consent-status view (Phase 3's sitemap
entry A4, arguably — reasonable to pull into Phase 4 alongside the team builder, since that's the
first place admins need to see student profiles together).

## Phase 4 — Team builder
- [ ] Scoring engine: shared interests 35%, overlapping free hours 30%, school-level spread 15%, role coverage 10%, time-zone closeness 10%
- [ ] Generate 3 team arrangements; admin picks/regenerates
- [ ] Drag-and-drop editor with live warnings (no shared free hour, age gap, team size); keyboard alternative for drag-and-drop (WCAG)
- [ ] Confirm → lock teams → assign mentor or interim admin (per DECISIONS.md #8, admins are the only mentors available initially) → notify students + schedule welcome call at best shared time

## Phase 5 — Team space
- [ ] Team header: name, roles (lead researcher/writer/builder/presenter), mentor (or "Propel admin" while interim), "Your mentor and Propel admins can see this chat" notice
- [ ] Chat (Realtime) with **report button** on every message (DECISIONS.md #3) → admin review queue
- [ ] Board (to do/doing/done, owner, due date) with keyboard alternative to drag-and-drop
- [ ] Notes (Tiptap shared doc), Sources (citation list, Plex Mono), Files (Storage)
- [ ] Milestones (default 5) + task breakdown; milestone state machine (locked → open → submitted → changes_requested/approved)
- [ ] Mentor/admin review panel: approve or request changes with comments
- [ ] The trail (flat version) rendered on team space + Home

## Phase 6 — Weekly rhythm
- [ ] Check-in scheduling with **Google Meet link** generated/attached per event (DECISIONS.md #2)
- [ ] Reminders: day-before and 1-hour-before, respecting each user's **quiet-hours setting** (on by default, DECISIONS.md #4)
- [ ] Progress update form: did / next / stuck (3 fields only)
- [ ] Scheduled jobs: missed check-in or 2+ "stuck" → alert in mentor Home + admin Overview
- [ ] Weekly digest email (Sunday evening) — content only in this phase, send wiring in Phase 10

## Phase 7 — Mentors
- [ ] Mentor Home, My teams, Reviews queue
- [ ] Ask-a-mentor: question → team's mentor first, escalate to subject mentors after 12h, unanswered-24h alert to admins; **report button** on questions/answers; answers saved to searchable Q&A library
- [ ] Office hours: mentor sets weekly slot (Google Meet link), any cohort student can join
- [ ] Interim-admin-as-mentor flows verified end-to-end (DECISIONS.md #8)

## Phase 8 — Learn
- [ ] Skill lessons: Mux playback, draft (mentor) → published (admin) states, captions
- [ ] Idea bank: question/subject/level entries, draft/publish flow
- [ ] Student Learn tab: lessons + idea bank browse

## Phase 9 — Showcase, pages, portfolio, certificates
- [ ] Admin: schedule Showcase Day, set run order (8–10 min + 5 min Q&A per team), Google Meet link
- [ ] Teams upload slides/demo + 150-word abstract
- [ ] Mentor marks project complete → auto-drafted project page (title, abstract, team+roles, mentor, sources, files, recording)
- [ ] Publish gate: team approval + under-18 members' consent covers publishing, else page stays private
- [ ] Portfolio page (`/u/username`): completed projects, role, mentor summary, cohort dates, certificates — display name only, no school/age/photo unless consent covers it
- [ ] Certificate PDF generation + public verification URL (`/api/certificates/[code]`)

## Phase 10 — Polish & launch
- [ ] Home "next step" banner (single highlighter item) wired to real state across all flows
- [ ] Weekly digest send (Resend) + event-based notifications (push + in-app) per ARCHITECTURE.md §13
- [ ] PWA manifest + Web Push subscription flow
- [ ] Landing page + `/how-it-works` + public project pages + showcase archive
- [ ] 3D layer: 6 scenes (landing hero, onboarding finish, home trail, milestone approved, showcase intro, certificate reveal) via `<Scene3D>` wrapper — lazy-loaded, static fallbacks, size/perf budgets from DESIGN.md §11
- [ ] Full accessibility audit (WCAG 2.1 AA, keyboard, focus, contrast, reduced motion, 200% text resize)
- [ ] Lighthouse mobile ≥ 85 on landing + Home with 3D enabled
- [ ] Seed script: 1 admin (owner), 3 approved mentors, 1 pending mentor, 16 students across school levels (incl. under-18 with approved/pending consent), 1 active cohort w/ 4 teams mid-project, 1 completed cohort w/ published pages + certificates
- [ ] README (local run, Supabase/Mux/Resend/Web Push config, Vercel deploy)
- [ ] Deploy to Vercel + Supabase cloud

---

**Carried-forward risk:** parental-consent flow is built to spec but not lawyer-reviewed (DECISIONS.md #5) — must be resolved before any real under-18 student is let in.

**Infrastructure status:**
- Supabase: live, migrated, verified (see Phase 1/2 notes above). `.env.local` has the real URL + publishable key.
- Vercel: a team ("propelofficial") already exists but this session's connection isn't authorized against it yet — every attempt returned a one-time SSO link that expired before it was opened. Nothing has been deployed. Next session: re-run the authorization, open the link promptly, then create/link the Vercel project and deploy.
- Email: Supabase's built-in auth-email sender needs "Confirm email" turned off (or custom SMTP) before signup works for anyone outside the org — see Phase 2 note above.

**Next step:** Phases 4–10 (team builder, team space, weekly rhythm, mentors portal, learn,
showcase/portfolio/certificates, PWA/3D/polish/deploy) are not started. Resolve the two
infrastructure items above, then continue with Phase 4.
