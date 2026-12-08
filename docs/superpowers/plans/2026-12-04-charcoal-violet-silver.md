# Charcoal, silver and violet re-theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-theme every screen to charcoal black 60% / silver-grey 30% / violet 10%, with visible grain.

**Architecture:** All colour flows from `src/styles/tokens.css` through the Tailwind `@theme` map in `src/app/globals.css`. Change values there, replace the few hard-coded hex values, add one glow token for the key action.

**Tech Stack:** Next.js 16.5, Tailwind CSS 4, three.js (landing scene).

**Spec:** `docs/superpowers/specs/2026-12-04-charcoal-violet-silver-design.md`

## Global Constraints

- Token names stay unchanged (`--paper`, `--sheet`, `--highlighter`, `--silver` …); only values change.
- Text contrast ≥ 4.5:1 body, ≥ 3:1 large text and UI edges (WCAG 2.2 AA).
- Violet never a large fill; logo artwork untouched.
- Deviation from spec, for contrast: violet used for text and small fills is the light tint `#a970ff`, and text on violet is charcoal, not white (white on `#a970ff` is under 3:1). `#8b3dff` is used for glows only.

## Review Focus

- Small violet link text on cards (`#1b1b1f`) must still pass 4.5:1 — checked by the contrast script in Task 1.
- Grain must not lower body-text contrast visibly — check screenshots at 100% zoom.
- Reduced motion: the new glow must not animate.
- PWA manifest colours must match the new page colour.
- 3D landing scene must still show the current stage in violet.

---

### Task 1: Tokens, grain, glow

**Files:** Modify `src/styles/tokens.css`, `src/app/globals.css`, `src/app/manifest.ts`

- [ ] Set values: paper `#131315`, sheet `#1b1b1f`, smudge `#232328`, rule `#34343b`, pencil `#9a9ca8`, graphite `#d4d6dd`, ink `#f2f3f6`, silver `#c7cad3`, silver-ink `#141417`, highlighter `#a970ff`, highlighter-ink `#131315`, lavender-deep `#5b1fc4`; add `--violet: #8b3dff` and `--glow: 0 0 0 1px rgb(139 61 255 / 0.55), 0 0 28px -4px rgb(139 61 255 / 0.55)`.
- [ ] globals.css: grain alpha 0.09 → 0.12; logo-loop drop-shadow rgba → `139,61,255`; add `--shadow-glow: var(--glow)` to `@theme` and `--color-violet`.
- [ ] manifest.ts: both colours `#131315`.
- [ ] Verify: node contrast script over pairs (graphite/paper, pencil/sheet, highlighter/sheet, highlighter-ink/highlighter, silver-ink/silver) — all ≥ 4.5.

### Task 2: Hard-coded colours and the key action

**Files:** Modify `src/components/landing/trail-hero.tsx`, `src/components/landing/trail-scene.tsx`, `src/app/app/(portal)/page.tsx:145`

- [ ] Replace `#9d94e8` → `#a970ff`, `#c9cbd3` → `#c7cad3`, `#f5f5f8` → `#f2f3f6`, `rgba(157,148,232,0.14)` → `rgba(139,61,255,0.16)`.
- [ ] Student Home next-step card: add `shadow-glow` (the one glow on that screen).
- [ ] Verify: `npx tsc --noEmit` and `npm run lint` pass.

### Task 3: Docs and live check

**Files:** Modify `docs/DESIGN.md` §2

- [ ] Rewrite the colour table with the values above and the 60-30-10 roles.
- [ ] Start `propel-dev` on localhost:3000; screenshot landing, login, student home, team space, mentor home, admin overview; no console errors.
