# Propel — Design System & Screen Structure (v3)

> Put this at `docs/DESIGN.md`. Implement tokens in `src/styles/tokens.css` and the Tailwind theme.
> No hard-coded colours, sizes or fonts in components.

## 1. Design direction

**Subject:** students doing real research together, in small teams, over about 10 weeks.
**Audience:** 11–22 year olds, plus mentors and parents who need to trust it.
**Primary job of every screen:** show the student their next step and their team.

**Concept: "the research notebook."** Propel should feel like a well-kept shared notebook:
clean paper, ink, and a highlighter marking what matters right now. Serious enough for a
college student, warm enough for a 12-year-old, never childish and never "corporate SaaS".

**Principles**
0. **Monochrome.** The whole product is black, white and greys. The only colour is the highlighter. Status is shown with icons, weight and fill, never colour alone.
1. **One highlighted thing per screen.** The highlighter colour marks the single most important item (the next step, the current milestone). Nothing else uses it.
2. **The team is always visible.** Teammates' faces and names appear wherever work happens. People are the reason students come back.
3. **Progress is a trail, not a score.** Progress is shown as where the team is on its project path, never as points, percentages to chase or rankings.
4. **Quiet everywhere else.** Neutral surfaces, few borders, no decorative gradients or shadows. The notebook stays calm so the work stands out.
5. **Left-aligned, readable.** All content left-aligned, reading width ≤ 72 characters, generous line height.

**Two registers.** Propel speaks in two voices, and they never mix:
- **Public pages are expressive, once.** These are the pages a first-time student, parent or mentor sees: the landing page, Innovation Tank, About us, Projects, Showcase, portfolios, certificates, and the sign-in, sign-up, consent and mentor/admin entry pages.
  - All of them sit on a live trail-of-light backdrop with a water-like cursor wake.
  - **The landing hero is the one loud moment:** the band at full strength, the giant fitted "PROPEL", flat highlighter-lime buttons.
  - **Everything else is quiet:** below the hero and on every other public page there are no giant words and no heavy type. Light display type, sentence case, violet as the only accent, and one line that draws itself through the five stages.

  The aim is to look crafted and alive without shouting, so newcomers take Propel seriously (section 12).
- **The apps stay quiet.** The student, mentor and admin apps (everything inside `AppShell`) take only the palette, the grain and the lime buttons. They get no backdrop, giant type or reveals. Work screens stay calm and fast, and the principles above apply in full.

## 2. Colour tokens

**60-30-10: charcoal black 60% · grey text and trim 30% · violet and lime 10%.** One dark theme everywhere, with a fixed grain layer (SVG noise, alpha 0.12) over the charcoal. Values live in `src/styles/tokens.css`; components never hard-code colours.

| Token | Value | Share | Use |
|---|---|---|---|
| `--paper` | `#131315` | 60% | Page background (grain sits on top) |
| `--sheet` | `#1B1B1F` | 60% | Cards, panels, editors, chat |
| `--smudge` | `#232328` | 60% | Hover, selected rows, quiet fills |
| `--rule` | `#34343B` | 30% | Borders, dividers |
| `--pencil` | `#9A9CA8` | 30% | Secondary text, hollow icons |
| `--graphite` | `#D4D6DD` | 30% | Body text |
| `--ink` | `#F2F3F6` | 30% | Headings, strongest text |
| `--action` | `#D4F25C` | 10% | Highlighter lime: the fill of primary buttons, plus the header's link underlines and the hero's scroll cue. Below the hero it appears only on real buttons (form submits, the 404's way back). The complement of the band's violet. One flat colour, never a gradient or sheen. Text on it is `--action-ink` `#131315` (≈14:1) |
| `--highlighter` | `#A970FF` | 10% | Violet accent, **accents only**: next step, current stage, active state, focus ring, unread dots. Never a button fill, never a large fill. Text on it is `#131315` |
| `--violet` | `#8B3DFF` | 10% | Glows only (3.7:1, too low for text); also the lit core of the public backdrop's band |
| `--lavender-deep` | `#5B1FC4` | 10% | Violet in shadow, 3D gradients |
| `--band-edge-blue` / `--band-edge-violet` | `#1F2F8C` / `#401A92` | 10% | The public backdrop's falloff, where the band blends out into the charcoal. Hue 225°–275°, lightness ≤ 35%, so they read as shades, not neon |
| `--band-title` | `#B37AFF` | 10% | The landing's giant "PROPEL" (drawn in the backdrop shader). Below the hero, the quiet register's only accent: the stage line and its stops, and the underline of content links |
| `--glow` | violet ring + 28px blur | 10% | `shadow-glow`: the ONE key action per screen |

**Primary buttons are lime, and flat.**
- The shadcn `Button` `default` variant is a flat `--action` fill with `--action-ink` text. Its hover is the same lime, a shade lighter.
- `outline` is a grey `--rule` hairline with `--graphite` text, so lime stays reserved for the main action.
- No button uses silver, a sheen or a glint (owner's call, 2026-12-05).
- Violet never fills buttons; the violet `shadow-glow` ring still marks the one key action.

**Print palette.** Under `@media print` the same tokens switch to ink on white:
- `--paper` and `--sheet` become `#fff`;
- `--ink` becomes black and `--graphite` `#222`;
- `--rule` becomes a light grey.

So anything built on the tokens prints legibly, and the charcoal pools behind public copy turn white and vanish.

The logo artwork keeps its own periwinkle-to-navy gradient; it is never recoloured. The band's blue edge sits next to it on purpose, which ties the backdrop to the mark.

**Status without colour** (accessible by design):
| State | Treatment |
|---|---|
| Approved / done | Filled black circle with white check, label "Approved" |
| Current | Highlighter swash behind label |
| Upcoming / locked | Hollow outline circle, pencil grey text |
| Changes requested | Outlined circle with "!" icon, bold label "Changes requested" |
| Error | Bold graphite text + warning icon + 2px graphite left rule (radius 0) |
| Warning (team builder, overdue) | Dashed border + warning icon + label |

Contrast: all text pairs meet WCAG AA (4.5:1); verify in Phase 1 with an automated check. On public pages the background behind text is the moving backdrop, so contrast is checked against the actual pixels:
- `.playwright-mcp/check-text-contrast.js` hides the text, screenshots each screen, and takes the 95th-percentile luminance behind every line;
- it then checks 4.5:1, or 3:1 for large text.
Role cue in the app header: student = filled black badge, mentor = outlined badge, admin = striped/hatched badge. Each also says the role in text.

## 3. Typography

| Role | Typeface | Notes |
|---|---|---|
| Display & headings | **Bricolage Grotesque** (variable, 200–800) | Expressive and friendly without being childish. Used for page titles, team names, project titles, showcase. |
| Body & UI | **Atkinson Hyperlegible Next** (400, 700) | Designed for legibility, good for younger readers and accessibility. |
| Citations & code only | **IBM Plex Mono** (400) | Only in the Sources tab and citations. Never for labels. |

**Scale (ratio 1.25, base 16px):** 13 / 16 / 20 / 25 / 31 / 39 / 49.
- Body 16/26, small 13/20, H3 20/28, H2 25/32, H1 31/38, display 39–49 (landing and showcase only).
- Sentence case everywhere. No all-caps labels. No eyebrow labels above headings.

**Public-pages exception** (the apps keep the rules above):
- **The hero only:** the landing's "PROPEL" is one giant word in Bricolage 800 uppercase, fitted to the width by `BigWord`. The header's text links and the lime buttons are 13px, weight 700, uppercase. Nothing else on the public site is set this way.
- **The quiet register** (everything below the hero, and every other public page), all sentence case:
  - **Page title:** Bricolage 300, `clamp(2.25rem, 1.7rem + 2.4vw, 3.5rem)`, balanced wrap.
  - **Lead** (the landing's opening sentences): Bricolage 300, up to 2rem.
  - **Section heading:** Bricolage 400, up to 1.75rem.
  - **Item title** (a stage, a project question, a person): Bricolage 500, up to 1.5rem.
  - **Body:** Atkinson 16/28 in `--graphite`; intros 18px.
  - **Meta** (who, when, how many): 15px, written as a plain sentence ("Lead researcher in Team Kestrel, Spring 2027"), in pencil lifted a quarter toward graphite so it holds 4.5:1 over the band. No middle-dot strings, no eyebrow labels, no mono labels.

## 4. Shape, space, motion

- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48, 64.
- Radius: 6px controls, 10px panels, full-round avatars only. Not everything is a card: lists are plain rows with a rule between them (in the apps; public lists are separated by space alone).
- Shadows: none, except popovers and dialogs.
- Touch targets ≥ 44px. Focus ring: 2px `--ink` with 2px offset, always visible.
- **2D motion:** UI motion stays minimal: instant, or a 150ms fade. All expressive motion lives in the 3D layer (section 11). In the apps, lime buttons get a 150ms shift to a lighter lime on hover and nothing more.
- **Public-pages exception.** Public pages have a few motions of their own, all in CSS with no smooth-scroll library:
  - **Hero fade** uses `scroll(root)`: the hero drifts down and fades over the first screen.
  - **The stage line draws itself.** The only motion below the hero: the line through the five stages draws from Question to Showcase as the stages scroll in (`view-timeline` on the trail, `stroke-dashoffset` on the line). Nothing else fades or rises in.
  - **Button hover:** a 150ms shift to a lighter lime. No shine, no sweep.
  - **Header links** brighten from grey to white and draw a 2px lime underline from left to right. **Content links** carry a thin violet underline that firms up on hover.
  - **Smooth scroll** is native `scroll-behavior: smooth`, for in-page links only.

  Browsers without scroll timelines show the line already drawn. The motion runs on screen only, because on paper nothing scrolls.

  Under `prefers-reduced-motion`:
  - the stage line is simply there, drawn;
  - there is no smooth scroll, and button and link colours change without a transition;
  - the underline appears without animating;
  - the backdrop draws one still frame.

## 5. Signature component: the trail

The project path, shown at the top of Home and the team space. The only decorative element in the product.

```text
  Question ──── Sources ──── Method ════ Results ──── Showcase
     ✓             ✓       [▓ highlighted ▓]   ○            ○
                             due Fri 12 Dec
```
- Done stops: filled black check. Current stop: highlighter swash behind the label + due date. Future stops: hollow.
- Clicking a stop opens that milestone's tasks.
- On mobile it becomes a compact horizontal scroller with the current stop centred.
- On capable devices the trail is rendered in 3D (section 11.2); this flat version is the fallback and the accessible version.

## 6. App shell

```text
Desktop (≥ 1024px)
┌────────────┬──────────────────────────────────────────────┐
│ Propel     │  Search…                     🔔   (avatar)   │
│            ├──────────────────────────────────────────────┤
│ Home       │                                              │
│ My team    │            page content                      │
│ Mentors    │            (reading width ≤ 720px,           │
│ Learn      │             wide views up to 1200px)         │
│ Showcase   │                                              │
│ Portfolio  │                                              │
│            │                                              │
│ [team avatars]                                            │
└────────────┴──────────────────────────────────────────────┘

Mobile (< 768px): top bar (title, bell) + bottom tab bar with 5 items
(Home, Team, Mentors, Learn, Me → Showcase + Portfolio + Settings)
```

## 7. Key screens

### Student Home: "what's next"
```text
Good evening, Aanya
┌─────────────────────────────────────────────────────────┐
│ ▓ Next: Add 2 sources for "Background" — due Thu ▓      │  ← highlighter, one only
│   [Open task]                                           │
└─────────────────────────────────────────────────────────┘
The trail  (Question ✓ ─ Sources ▓ ─ Method ○ ─ Results ○ ─ Showcase ○)

This week                         Your team · Tidepool
- Check-in Wed 6:00 pm  [Join]    (R) Rohan: "found a 2023 paper on…"
- 3 tasks: 1 doing, 2 to do       (M) Mei posted her update
- Mentor reviewed Question ✓      (K) Kabir — stuck on survey design
                                  [Open team chat]
```

### Team space (tabs: Chat · Board · Milestones · Notes · Files · Check-ins)
```text
Tidepool  · Lead researcher: Aanya · Writer: Mei · Builder: Kabir · Presenter: Rohan
Mentor: Dr. Priya (or "Propel admin" while interim)
"Your mentor and Propel admins can see this chat"
The trail
┌ Board ───────────────────────────────────────────────────┐
│ To do            │ Doing             │ Done              │
│ Survey draft (K) │ Find sources (A)  │ Pick question ✓   │
└──────────────────────────────────────────────────────────┘
```
Chat sits on the right on wide screens next to Board/Notes so talk and work are side by side.

### Weekly progress update (after check-in)
Three short fields, nothing else: **What I did · What's next · Where I'm stuck (optional)**.

### Admin team builder
```text
Cohort: Spring 2027 · 16 students            [Regenerate]
Option A (fit 86)   Option B (fit 81)   Option C (fit 79)
┌ Team 1 ───────┐ ┌ Team 2 ───────┐ ┌ Team 3 ───────┐ ┌ Team 4 ───────┐
│ Aanya  (high) │ │ …             │ │ …             │ │ …             │
│ Rohan  (high) │ │               │ │               │ │               │
│ Mei    (high) │ │               │ │               │ │               │
│ Kabir  (high) │ │               │ │               │ │               │
│ Shared: bio,  │ │               │ │ ⚠ no shared   │ │               │
│ env science   │ │               │ │ free hour     │ │               │
│ Free: Wed 6pm │ │               │ │               │ │               │
└───────────────┘ └───────────────┘ └───────────────┘ └───────────────┘
Unplaced: —                         [Assign mentors]  [Confirm teams]
```
Drag students between teams; warnings update live (dashed border + warning icon + text).

### Public project page & portfolio
```text
[Project title — Bricolage 39]
Tidepool team · Spring 2027 cohort · Mentored by Dr. Priya
Abstract (≤ 150 words)
Team: Aanya (Lead researcher) · Mei (Writer) · Kabir (Builder) · Rohan (Presenter)
Showcase recording · Slides · Sources (Plex Mono citations)
Verified by Propel  [verify link]
```
Portfolio = a student's list of completed projects, role, mentor, dates and certificates.
Display name only; no school, age or photo unless consent allows.

## 8. Component inventory

AppShell · SideNav · BottomTabs · TopBar · NotificationBell · Avatar/AvatarStack · Trail ·
NextStepBanner (only highlighter user) · TaskBoard + TaskCard · MilestoneHeader · ReviewPanel ·
ChatPanel + MessageRow · NotesEditor (Tiptap) · SourceList + CitationRow · FileList ·
CheckInCard · ProgressUpdateForm · QuestionComposer + AnswerRow · OfficeHoursList ·
LessonPlayer · IdeaList · ShowcaseSchedule · ProjectPage · PortfolioList · CertificateCard ·
TeamBuilderBoard + TeamColumn + FitBadge + ConflictWarning · EmptyState · Skeleton · Toast · Dialog.

## 9. Words

- Write for students: "your team", "next step", "check-in", "showcase". Never "users", "submissions queue" or "engagement".
- Buttons say exactly what happens: "Post update", "Submit for review", "Join check-in". The toast repeats the verb: "Update posted".
- Empty states invite action: "No sources yet. Add the first one your team found."
- Errors say what happened and how to fix it, with no apologies.
- Reminders are about people and plans, never guilt: "Your team meets tomorrow at 6 pm", never "You've been away for 3 days".

## 10. Accessibility checklist (required)

WCAG 2.1 AA contrast · full keyboard use including drag-and-drop alternatives in Board and Team builder ·
visible focus · labelled fields · captions on lessons and showcase recordings · reduced motion ·
text resizes to 200% without breaking layout · screen-reader names for the trail stops ("Milestone 2 of 5, Sources, current, due Thursday").

## 11. 3D animation layer

### 11.1 Rules
- **Look:** monochrome "paper and graphite" world. Matte white and grey materials (paper sheets, folded paper, graphite blocks), soft studio lighting, gentle shadows. The highlighter yellow is the only coloured object in any scene and always marks "you are here / next".
- **Where 3D is used (only these 6 places):** landing hero, onboarding finish, the trail on Home, milestone-approved moment, Showcase Day intro, certificate reveal. (The landing's 3D trail was removed on 2026-12-07; the landing now uses the flat stage line, section 12.1.)
- **Where 3D is never used:** chat, board, notes, sources, files, forms, mentor tools, admin app. Work screens stay flat and fast.
- **Never blocks anything:** 3D loads after the page is usable, never delays input, and every scene has a static image fallback with the same meaning.
- **Fallback triggers:** `prefers-reduced-motion`, no WebGL2, low-end device (≤ 4GB RAM or `navigator.hardwareConcurrency` ≤ 4), Save-Data on, or slow connection (2G/3G). Fallback = pre-rendered still (AVIF/WebP) of the same scene.
- **Budgets:**
  - ≤ 250KB gzipped JS for the 3D runtime (lazy-loaded, never in the main bundle);
  - each model ≤ 150KB (glTF + Draco/meshopt);
  - 60fps target, with the device pixel ratio capped at 1.5;
  - rendering pauses when off-screen or when the tab is hidden;
  - **only one *animating* canvas at a time.** The public backdrop (section 12) pauses, holding its last frame, whenever a `Scene3D` canvas is on screen.
- **The public backdrop belongs to this layer.** It is raw WebGL (no three.js, about 20KB) and the same fallback triggers apply, with these differences:
  - a "constrained" device means fewer than 4 cores, under 4GB of memory, Save-Data, or `2g`/`slow-2g`, matching `Scene3D`;
  - reduced motion gets one still frame;
  - no WebGL or a constrained device gets a CSS haze of blurred violet and blue gradients over the charcoal.
- **Touch rule:** on touch input the band drifts but never draws a wake, because a finger scrolling would smear ink everywhere. A touch-only device never builds the fluid solver.
- **Accessibility:** canvases are `aria-hidden`; the meaning is always in real text next to them. Animations ≤ 1.5s except the landing hero idle loop, which is slow and can be paused.

### 11.2 The six scenes

| # | Where | Scene | Motion |
|---|---|---|---|
| 1 | Landing hero | A 3D paper trail winding up a gentle slope, with 5 paper stops; small folded-paper figures (the team) walk it together; one stop glows highlighter yellow | Slow idle loop; camera drifts slightly with scroll/cursor (disabled on touch) |
| 2 | Onboarding finish | The student's profile card folds into a paper plane and lands on a cohort "table" with 3 other planes | 1.5s, once |
| 3 | Home: the trail | Low-poly paper path with 5 stops seen at a slight isometric angle; finished stops are stacked paper, current stop has a highlighter flag | Static with gentle hover tilt; click a stop to open it |
| 4 | Milestone approved | The highlighter flag lifts off the finished stop and plants itself on the next one; finished stop folds flat into a "page" | 1.2s, once per approval |
| 5 | Showcase Day intro | Paper stage; each team's project title unfolds as a standing paper sign in run order | 2s at start of the showcase page, then static |
| 6 | Certificate reveal | Certificate slides out of a paper envelope and turns to face the student | 1.5s, once; then the flat PDF view |

### 11.3 Tech
- **React Three Fiber** + **@react-three/drei** (Three.js) for scenes; models authored in Blender, exported as glTF with Draco/meshopt compression.
- Load scenes with `next/dynamic` (`ssr: false`) behind an intersection observer; show the static fallback image first and cross-fade to the canvas when ready.
- One shared `<Scene3D>` wrapper handles fallback detection, DPR cap, pause-when-hidden and the reduced-motion check. No scene renders without it.
- Optional: **Spline** for the landing hero prototype only, exported to R3F before launch for size control.
- Performance gate in CI: Lighthouse mobile performance ≥ 85 on Home and landing with 3D enabled.

## 12. Public pages

The two public registers from section 1: one loud hero, everything else quiet. The parts live in `src/components/public/`; every public page renders inside `PublicShell` (header, backdrop, footer) or `FormFrame` (the shell plus one opaque form panel).

### 12.1 Propel's own motifs
- **The trail of light (backdrop).** One fixed canvas behind every public page: a band of violet light that climbs from lower-left to upper-right, the direction the trail climbs and the logo's swoosh points.
  - It meanders slowly, with soft folds and grain.
  - Its edges blend through `--band-edge-violet` and `--band-edge-blue` into the charcoal, and shimmer between the two when the band or the wake moves.
  - The cursor leaves a water-like wake: thin darts with a bright rim that heal back to charcoal.
  - **Strength:** only the landing passes `PublicShell hero`: its band is full in the first screen and eases to an ambient level (28%) once you scroll past it. Every other public page holds the band at ambient from the top, so the hero stays the one loud screen and inner-page text keeps its contrast.
  - **Coverage:** at least 60% of the landing's first screen reads as charcoal (`scripts/check-charcoal-share.py`).
  - The band's clock is shared across pages, so moving between public pages continues the drift instead of restarting it.
- **The hero word.** The landing's "PROPEL" is drawn inside the shader, in `--band-title` purple, so a fast stroke cuts a thin slit through it that heals.
- **Highlighter lime actions.** Buttons are a flat lime block with charcoal text. The header's text links are grey uppercase that turn white and draw a lime underline on hover and focus (section 4). Lime is the true complement of the band's violet, so the one action on a screen always stands out from the light behind it.
- **The stage line** (`StageTrail`). The five stages, Question to Showcase, strung on one thin violet line with a small violet stop for each.
  - On wide screens (1280px and up) each stage sits a step higher than the one before, so the line climbs left to right, the same direction as the band of light behind it. The stops step up evenly, so one straight line passes through all five.
  - Below 1280px it runs down the left edge as a vertical list.
  - It is an ordered list, because the order is real. Nothing else on the public site is numbered: sections have no numbers or markers.
  - It appears on the landing (the five platform stages) and on Innovation Tank (its own seven-step timeline).
  - Update, 30 Dec 2026: it is now a nearly straight glowing crack with one short branch between stops, built in `crack-geometry.ts`.
- **Legible pools.** Copy that can sit on the band (the hero intro, page intros and meta) has a soft radial charcoal pool behind it rather than a hard box.
- **Header and footer.**
  - The header holds the logo with text links and a lime "Join" button. It is part of the hero screen and is unchanged by the quiet register.
  - The footer is quiet: the logo mark, one line ("Free for every student. Real research in a small team, with a mentor beside you."), a sitemap of sentence-case links that underline in violet on hover, and © with the current year. No closing slogan, no buttons.

### 12.2 Page anatomy
- **The landing below the hero:** the lead sentences on the left with "A real team / mentor / result" as a definition list on the right; "Five stages, one at a time" with the stage line; a short mentor invitation with a text link. Sections are separated by space, not rules.
- **`PageHead`:** a page title in Syne 700 (the only use of that face), an optional meta sentence, an optional intro. Long titles (a project's question, a person's name) use the same title style.
- **Glass cards** (About us, the landing's mentor call): frosted, with a 24px radius. They are the one exception to the two-radius rule.
- **Intro:** the PROPEL launch plays on every full page load and is gone after 1.15s.
- **`PageSection`:** a sentence-case `h2` with an optional meta note, then the content. No markers, no numbers.
- **Lists** (projects, Showcase Days, portfolio entries, team members) are item titles as violet-underlined links with a meta sentence under each, separated by space.
- **Long text** (a project's abstract) is plain intro-size text on the ambient backdrop. Sources are a numbered list in body type (citations really are numbered); mono is kept only for certificate verification codes.
- **Forms** sit on one opaque panel, centred near the top of the page. The form keeps its own heading (Bricolage 400), which names the page: "Log in", "Mentor log in", "Admin log in", "Join Propel".
- **Print:**
  - the backdrop, header, footer, skip link and scroll cue are hidden;
  - the stage line prints drawn, in ink;
  - the print palette (section 2) turns everything to ink on white;
  - links print as plain ink, and the lime button keeps its shape with an ink outline;
  - the WebGL hero word prints as text.

### 12.3 Deliberate deviations from the restyle spec
Recorded from `docs/superpowers/specs/2026-12-05-public-pages-restyle-design.md` and its plan.

**Spec values changed**
- **Idle pause:** the backdrop stops drawing after **8s** of pointer idle at ambient strength, not 2s, so a fading wake is never frozen half-visible.
- **Constrained device:** it means fewer than 4 cores, under 4GB of memory, Save-Data, or `2g`/`slow-2g`. This matches `Scene3D`; the spec said ≤ 4 and 2G/3G.
- **`--band-edge-violet`:** it is `#401A92`. The spec's ≈`#4B1FA8` breaks its own lightness ≤ 35% rule.

**How it's built**
- **Form pages carry no decoration.** The forms keep their own `h1`s, which change with form state ("Check your email"). The mentor and admin log-in pages pass their own title to the shared `LoginForm`.
- **A skip link was added.** The spec assumed one existed.
- **Hero title lookup:** the backdrop finds the hero title through `[data-backdrop-title]`, not a ref. A ref can't cross from a server page into a client component.
- **The page scrollbar stays visible.** The clone hid it.
- **WebGL probe:** the device check releases its probe WebGL context and caches the result. Otherwise repeated navigations hit the browser's limit on live contexts.

**Page decisions**
- **How it works drops its own calls to action.** The footer carries the same pair on every page.
- **New not-found page:** a public `not-found` page ("This page isn't here.") keeps missing projects, showcases and portfolios inside the frame.

**Owner's change after the build (2026-12-05)**
- **No silver anywhere.** The owner didn't like the shine on the buttons and asked for another, complementary colour.
  - Buttons are now flat highlighter lime (`--action`), with no sheen and no glint.
  - Links are grey text with a lime underline.
  - `--silver`, `--silver-ink` and `--silver-sheen` are deleted, and a palette test keeps them out.

**Owner's change: quiet below the hero (2026-12-07)**
- The owner asked to keep the landing's first screen exactly as it was, and to remove and redesign everything below it and every other public page, with nothing as bold.
  - Kept: the header, the band at full strength, the GL "PROPEL", the intro, the lime buttons and the scroll cue.
  - Removed: the giant words and violet watermark words on inner and form pages, the numbered uppercase trail-stop markers, the 3D trail on the landing (`trail-hero`, `trail-scene`), the full-screen stage panels and their mini trails, the statement-size headings, the uppercase labels, the fade-up reveals on every row, and the footer's closing call.
  - Added: the quiet register (section 3), the stage line (12.1), `PageSection`, `TextLink` and `QuietLink`, and the rule that only the landing hero gets the band at full strength.
  - Checked: text contrast over the live backdrop on the landing, How it works, Projects, Showcase, a 404 and an invalid certificate, at 1440px and 390px. No line falls below 4.5:1 (3:1 for large text).

**Carried over from the amendment**
- **No smooth-scroll library**, no paper-tape hover and no line-split reveals. These are replaced by native smooth scroll, flat lime actions and one CSS scroll-driven line, per the spec's amendment ("Propel's own take, not a port").
