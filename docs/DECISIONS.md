# Propel — Decisions log

> Answers to the OPEN DECISIONs raised in `ARCHITECTURE.md` and `DESIGN.md`, recorded per
> `Propel Claude Code Prompt.md` section 1, step 3. If a later decision changes ARCHITECTURE.md
> or DESIGN.md, that doc is updated and a note is added here with the date.

| # | Decision | Answer | Notes / risk |
|---|---|---|---|
| 1 | Onboarding profile (ARCHITECTURE.md §6) | **Confirmed as written** — 4 screens: About you, Interests, How you work, Your goal. | Build exactly as drafted. |
| 2 | Video calls (check-ins, office hours, Showcase Day) | **Google Meet links for v1.** | No built-in video (Daily/LiveKit) in this build. Revisit if usage demands it. |
| 3 | Report button (chat, ask-a-mentor) | **Add it.** | Every message/question gets a report action → admin review queue. Not in original DESIGN.md component inventory; added to TaskBoard/Chat scope. |
| 4 | Quiet hours | **User setting, on by default.** | Per-user quiet-hours window suppresses push; email digest unaffected. |
| 5 | Parental consent method (India DPDP Act) | **Build the parent-email-approval flow from ARCHITECTURE.md §5 (consent recorded: who/when/method).** **No lawyer will be hired to review it before launch.** | ⚠️ **Compliance risk, explicitly accepted by the owner.** The flow is built to the documented spec (consent required before an under-18 account activates; decline/no-response deletes data per the timers in §5) but it has **not** been reviewed by a lawyer against India's DPDP Act + Rules 2025. This is a real legal exposure if the product goes live with real under-18 users before that review happens. Flagging again here so it isn't lost: get a lawyer's review before any real (non-seed/test) under-18 student signs up. |
| 6 | Launch country / time zone / cycle length / cohort size | **India, IST. 10-week cycles. Cohort size 12–20 (→ 4–5 teams of 3–4).** | Matches ARCHITECTURE.md defaults exactly; no doc changes needed. |
| 7 | Brand / logo | **Claude Code designs the logo** — but the owner wants a genuinely polished mark, not a placeholder text wordmark. | Will produce a real logo (symbol + wordmark lockup) in Bricolage Grotesque, monochrome with the highlighter-yellow accent, following DESIGN.md §1–3. Treated as a small design pass of its own before/within Phase 1, not a throwaway. |
| 8 | First admin / mentor readiness | **Owner is the first admin.** No mentors recruited yet — **admins act as interim mentors** on every team until real mentors are approved and assigned, per ARCHITECTURE.md §11 interim rule. | Seed script's "1 admin" account = the owner's account, set via env/config at setup time, not hardcoded. |

---

**Still open / to revisit before real users:**
- Legal review of the parental-consent flow (DPDP Act + Rules 2025) — explicitly deferred, not resolved.
- Recruiting real mentors (currently zero; admins stand in).
