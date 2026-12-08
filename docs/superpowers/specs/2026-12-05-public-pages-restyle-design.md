# Propel public pages: live backdrop, giant type, silver buttons — design

Date: 2026-12-05 · Status: approved, amended the same day · Owner decisions marked **(user)**, my calls marked **(call)**.

## Amendment: Propel's own take, not a port **(user)**

The user asked mid-build: "you do not need to copy the things from the old one, think on your own". The principles stay. Propel gets its own versions of each piece. Where this section conflicts with anything below, this section wins.

| Below says | Now |
|---|---|
| Backdrop is a fork of the clone's band shader (S-shaped band) | A **fresh shader**. The band is a **rising trail of light**: from lower-left to upper-right, the direction the trail climbs and the logo's swoosh points. It meanders gently and has soft folds and the blue/violet falloff. Only the generic fluid solver (`src/components/public/fluid.ts`, written in this project) is shared. |
| Silver buttons with the paper-tape hover | **Chrome glint.** On hover or focus a narrow bright diagonal highlight sweeps once across the silver (≈600ms). Text links also draw a 1px silver underline from left to right. No tape, no Propagande textures. |
| Line-split reveals, Lenis smooth scroll, JS hero drift | **CSS scroll-driven motion:** `animation-timeline: view()` for reveals (rise 24px, fade in, 4px blur clearing) and `scroll()` for the hero fading out. Browsers without support show everything statically. No Lenis: native scrolling, plus `scroll-behavior: smooth` when motion is allowed. |
| `FitTitle` per-letter giant title | **`BigWord`**: one fitted word, measured once and refitted on resize, revealed as a whole. The backdrop rasterises the whole word from its rectangle and computed font. |
| `/01` four-column label grid and section heads | **Trail-stop markers.** Each section opens with a small silver ring, its number and its name, on a thin rule, like a stop on the trail. |
| Header "PROPEL / RESEARCH PLATFORM" grid; footer with a giant fitted "PROPEL" | **Own header:** logo mark + wordmark on the left; silver links and a "Join" button on the right. **Own footer:** a closing call to action ("Ready for a real question?" + Join), silver sitemap links, the logo mark, © year, and a native `#top` link. |

## 1. Intent

The owner liked the look we built at `/propagande`, our copy of propagande.studio. It has:

- a live, grainy "fabric" backdrop with a band of light;
- a cursor that cuts through it like a finger through water;
- giant single-word titles;
- small all-caps labels on a numbered grid;
- silver text buttons with a paper-tape hover;
- lines that slide up into view as you scroll.

They want Propel's own public site to follow the same design principles, in Propel's own identity. **(user)**

The aim is a public site that feels crafted and alive, so students, parents and mentors arriving for the first time take Propel seriously. The product's work screens stay calm.

## 2. Scope **(user: "Public pages")**

**Full look** (backdrop, giant type, silver buttons with tape hover, scroll reveals):

| Route | File(s) |
|---|---|
| Landing | `src/app/page.tsx` |
| How it works | `src/app/(public)/how-it-works/page.tsx` |
| Projects list and project page | `(public)/projects/page.tsx`, `(public)/projects/[slug]/page.tsx` |
| Showcase list and one showcase | `(public)/showcase/page.tsx`, `(public)/showcase/[cycle]/page.tsx` |
| Portfolio | `(public)/u/[username]/page.tsx` |
| Certificate check | `(public)/certificates/[code]/page.tsx` |
| Sign-in and sign-up family | `(auth)/layout.tsx` and every page under `(auth)`: login, signup, signup/parent-email, reset-password (+confirm), consent-pending |
| Parent consent | `(public)/consent/[token]/page.tsx` |
| Mentor and admin entry | `mentor/apply`, `mentor/login`, `admin/login` |

**Palette, grain and silver buttons only** (no backdrop canvas, no giant type, no scroll reveals):
- the student app;
- the mentor app;
- the admin app.

Everything that renders inside `AppShell` is in this group.

## 3. Goals, non-goals, anti-goals

**Goals**
1. One shared kit of parts that every public page uses, so the pages look like one site.
2. The backdrop:
   - is mostly charcoal black;
   - has a slow-moving purple band of light;
   - where the band and the cursor's wake move, shades of purple and blue blend out into the charcoal. **(user)**
3. Buttons and button-like links are silver, built on **#C0C0C0**. **(user)**
4. The cursor "water" wake from the clone works on the public backdrop: thin pointed darts with a rim, ripples at the end, and the hero title slit that heals.
5. The giant hero word "PROPEL" stays purple. **(user, earlier: "keep it purple and use the silver for the buttons")**
6. Every public page still works fully without WebGL, with reduced motion, and on a phone.

**Non-goals**
- No Propagande assets or words. That rules out:
  - the Lay Grotesk fonts;
  - the studio mark;
  - team photos;
  - the showreel;
  - their copy;
  - their "% loader" intro screen.

  Propel keeps its own fonts (Bricolage Grotesque, Atkinson Hyperlegible Next), its own logo and its own words.
- No change to app layouts, flows or data. No backend change.
- The `/propagande` clone is not redesigned. It only changes where it imports the fluid engine from (section 6.1).

**Anti-goals** (failure even if it "works")
- Text that is hard to read because it sits on the moving band.
- A form that stutters or lags because of the backdrop.
- A site that reads as a copy of Propagande instead of Propel.
- Work screens in the apps picking up motion or giant type.

## 4. Approaches

These were considered when the approach was agreed:

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Reuse the clone's raw WebGL engine** (`fluid.ts` solver + the band shader) as one shared, fixed backdrop for public pages | Already tuned and approved. Small: no three.js, about 20 KB. Needs a recolour and a fallback path. | **Chosen** |
| B. Keep the current CSS "haze" (blurred radial gradients in `landing.module.css`) | Cheap, but it has no water cursor and no fabric folds, so it can't meet the brief | Kept only as the no-WebGL fallback |
| C. Rebuild the backdrop as a React Three Fiber shader | Fits the existing 3D stack, but it adds weight and re-does work that already exists | Rejected |

## 5. Look

### 5.1 Colour

`src/styles/tokens.css` stays the single source.

| Token | New value | Change |
|---|---|---|
| `--silver` | `#C0C0C0` | was `#C7CAD3` **(user)** |
| `--silver-ink` | `#141417` | unchanged (≈10:1 on #C0C0C0) |
| `--silver-sheen` (new) | `linear-gradient(180deg, #ececec 0%, #c0c0c0 44%, #8f8f8f 51%, #c0c0c0 58%, #dcdcdc 100%)` | chrome version of #C0C0C0, for button fills and silver text **(call)** |
| `--paper` | `#131315` | unchanged: the charcoal majority |
| `--band-violet` (new) | `#8B3DFF` family (reuses `--violet`) | the band's lit core |
| `--band-edge-violet` (new) | ≈ `#4B1FA8` | inner falloff of the band **(call: tune by eye)** |
| `--band-edge-blue` (new) | ≈ `#1F2F8C` | outer falloff, where it meets charcoal **(call: tune by eye)** |
| `--highlighter` | `#A970FF` | unchanged; now only accents, no longer the primary-button fill |

Rules for the blue/purple shades **(call)**:
- Hue stays between about 225° (blue) and 275° (violet).
- Lightness stays at or below about 35%, so they read as shades in the charcoal, not neon.
- The blue sits next to the logo's own periwinkle-to-navy gradient, so it ties the backdrop to the brand mark.

### 5.2 The backdrop (WebGL)

This is the clone's "band" mode with a new palette and one new colour stage:

```text
 charcoal ── deep blue ── deep violet ── violet band core (lit folds) ── deep violet ── deep blue ── charcoal
 (≥ 60% of the hero)  ←───── the band's falloff: shades of blue and purple ─────→
```

**Coverage.** The band is narrower and darker than the clone's, so that about **60% or more of the first screen reads as charcoal**. This is checked on a 1440×900 screenshot (section 9).

**Falloff colour.**
- The shader gets an extra stage between the dark and mid colours, `uEdgeA` (blue) and `uEdgeB` (violet).
- The blue/violet mix shifts slowly with time and with the fluid's velocity.
- So when the band or the wake moves, its edges shimmer between purple and blue before they sink into charcoal. **(user's "when it moves" request)**

**Wake.**
- The cursor wake still pinches the fabric toward a mid tone and draws a thin bright rim.
- On charcoal areas, that mid tone is the blue/violet edge shade. A dart drawn across empty charcoal leaves a faint indigo-violet sheen that heals back to charcoal.

**Grain.** Static per-pixel grain stays as in the clone (screen-space and not re-rolled each frame), at about the clone's strength.

**Hero title (landing only).**
- "PROPEL" is drawn into the shader in purple, the same as the clone, so the fresh dart cuts a thin slit that heals through speckle.
- Font: Bricolage Grotesque 800, uppercase, fitted to the width.

**Placement.**
- The backdrop is one canvas, `position: fixed`, filling the viewport behind the page (`z-index: -1`, `aria-hidden`).
- Each public page mounts one instance through the shared frame.
- The band's clock is module-level **(call)**. Moving between public pages remounts the canvas but continues the band's drift instead of restarting it; the wake simply starts empty.

**Hero title position.** The canvas is fixed while the hero scrolls, so the in-shader "PROPEL" follows the DOM `h1`'s on-screen rectangle every frame. It re-rasterises only when the size changes and otherwise offsets the texture. As you scroll away, the title leaves with the page, exactly where the DOM title is.

**Scroll dimming.**
- The band is at full strength in the first viewport.
- As you scroll it eases down to an "ambient" level (about 25–30% of its light) and stays there.
- Most reading happens over near-charcoal; the wake still works everywhere.

**Other pages.** The same backdrop runs without the in-shader title, so the band and wake appear on every public page. **(call)** This gives one continuous world. The alternative, a hero-only canvas on the landing, would make the other pages flat again.

### 5.3 Type

- **Giant titles.**
  - Bricolage Grotesque 800, uppercase, fitted to the container width (the `FitTitle` idea), tight leading.
  - Only for short words or phrases (about 14 characters or fewer): "PROPEL", "HOW IT WORKS", "PROJECTS", "SHOWCASE", "JOIN", "LOG IN".
  - Long titles (project names, people's names) use the "statement" size instead: `clamp(1.75rem, 4.4vw, 4rem)`, weight 600, balanced wrap.
- **Labels.** 13px, weight 700, uppercase, on a 4-column numbered grid (`/01`, `/02`…). The landing already does this.
- **Body.** Atkinson 16/26, max about 72 characters wide.
- This breaks DESIGN.md §3 ("sentence case everywhere, no all-caps labels") on public pages only. DESIGN.md gets an explicit public-pages exception; the apps keep sentence case.

### 5.4 Silver buttons

**Public pages**

- **Primary button** (one per view, e.g. "Join the next cohort"):
  - a solid block filled with `--silver-sheen`, with `--silver-ink` text;
  - at least 44px tall, 6px radius.
  - **Hover / focus:** the paper-tape strip sweeps across, the same "scotch" motion as the clone.
  - **Press:** shifts down 1px.
  - **Focus ring:** keeps the violet 2px ring.
- **Text link button** (nav, footer, "See how it works", "Log in"):
  - uppercase label text in silver chrome (`background-clip: text` with `--silver-sheen`);
  - tape hover;
  - at least 44px hit area via padding.
  - The clone's fix carries over: child spans with transforms get the gradient too, or they turn invisible.

**Apps**

- The shadcn `Button` `default` variant becomes the silver fill (`--silver-sheen`, `--silver-ink` text). Before, it was a violet fill.
- `outline` gets a silver hairline border with silver text.
- No tape animation in the apps **(call)**. Work screens keep the "instant or 150ms fade" rule, so hover is a 150ms brightness lift.
- The violet `shadow-glow` ring stays as the marker of the one key action per screen.

### 5.5 Motion (public pages only)

- **Scroll reveals.** Lines slide up from a mask when they enter the view: an IntersectionObserver plus a CSS transition, staggered per line. This is the clone's `Lines`/`split-line` pattern, rebuilt with Propel class names.
- **Smooth scroll.** Lenis on public pages, which is already a dependency. It is off under reduced motion. **(call)** If Lenis fights a form or the 3D trail drag, the builder may leave it off on that page.
- **Hero.** The content drifts down and fades as the next section covers it, as in the clone's `Hero`.
- **Reduced motion:**
  - no Lenis;
  - reveals show immediately;
  - the backdrop renders one still frame (no drift, no wake);
  - the tape hover becomes a plain colour change.

## 6. Parts (the shared kit)

All new public parts live in **`src/components/public/`** **(call)**:

| Part | What it is |
|---|---|
| `fluid.ts` | The stable-fluids solver, **moved** from `src/components/propagande/fluid.ts`. The clone re-imports it from here, so there is one engine. Its API is unchanged. |
| `backdrop.tsx` | Client component, one per page tree. It owns: the canvas; WebGL2 with WebGL1 fallback; the band + palette shader (a fork of the clone's `gl-field.tsx` band mode with the new falloff stage); the pointer stroke code; scroll dimming; pause rules; fallbacks. Optional prop `title?: RefObject<HTMLElement>` for the in-shader hero word. |
| `silver-button.tsx` | `SilverButton` (solid) and `SilverLink` (text) with the tape layer. Each renders a Next `Link` for internal routes, `<a>` for external links, or `<button>` for actions and form submits. |
| `reveal.tsx` | `useInView`, `Lines` (line-mask reveal) and `FitTitle` (giant fitted word), ported from `propagande/primitives.tsx` with Propel class names. |
| `smooth-scroll.tsx` | The Lenis instance and `useScrollFrame` fan-out, ported from `propagande/scroll.tsx`. |
| `public.module.css` | The styles for the above: grid, labels, statement, giant title, reveal masks, tape, silver text. These are colour tokens only, with no hard-coded colours except the backdrop's shader uniforms, which read token values at runtime. |

**`PublicShell`** (`src/components/layout/public-shell.tsx`) is rewritten:

- **Header.** A 4-column grid:
  - the logo mark;
  - "PROPEL / RESEARCH PLATFORM";
  - a one-line tagline;
  - the nav as `SilverLink`s: How it works · Projects · Showcase · Log in.
  - "Join" is a small `SilverButton`. On phones the nav collapses to Log in and Join.
- **Footer** (Propel's own content in the clone's layout):
  - a `/NN` label and the statement "Do real research, with your team.";
  - sitemap `SilverLink`s: How it works · Projects · Showcase · Become a mentor · Log in;
  - a giant fitted "PROPEL";
  - "© Propel 2026";
  - "Back to top".
- **Wiring.** The shell mounts `Backdrop`, `SmoothScroll` and the skip link. The `bare` prop stays for the landing, which draws its own header in the hero.

**`FormFrame`** (new, `src/components/public/form-frame.tsx`):

- It is the public shell plus a centred, opaque `--sheet` panel, so fields never sit on the moving band. A short giant title sits above the panel ("LOG IN", "JOIN").
- It is used by `(auth)/layout.tsx` and by `mentor/apply`, `mentor/login` and `admin/login`. Those three currently copy the auth layout by hand.
- `admin/login` stays unlinked from everywhere (ARCHITECTURE.md §3). Using the frame adds outgoing links only.

**Buttons inside forms.** Forms keep the shadcn `Button`, which is now silver (section 5.4), so their pending and disabled logic is untouched. `SilverButton` and `SilverLink` are for navigation and calls to action. **(call)**

**Footer year.** The footer year comes from the current date, not a hard-coded 2026.

## 7. Page treatments

- **Landing.**
  - Hero:
    - the backdrop at full strength;
    - the in-shader purple "PROPEL";
    - a meta row;
    - the intro line;
    - `SilverButton` "Join the next cohort" and `SilverLink` "See how it works";
    - "(SCROLL)" and "/01".
  - Sections /02–/06 keep today's words, restyled with line reveals.
  - The stage panels lose their CSS haze, because the backdrop shows through. Each panel gets a faint charcoal scrim so the giant stage names stay legible.
  - The trail section keeps the 3D `TrailHero`. **The backdrop pauses whenever any `Scene3D` canvas is on screen** (today that is only the trail), so only one canvas animates at a time.
  - `Scene3D` reports its visibility through a tiny shared signal that the backdrop listens to.
- **How it works.**
  - Giant "HOW IT WORKS".
  - /01 five stops, as ruled rows (number, giant-ish stage name, blurb) instead of cards.
  - /02 a normal week, as ruled rows.
  - /03 safe by design.
  - /04 what you leave with.
  - CTAs as silver.
- **Projects / Showcase lists.**
  - Giant word title.
  - Entries as ruled rows: title in the statement size, team and cycle as labels.
  - Row hover shows the tape on the row's link.
  - Empty states keep their current words.
- **Project page / Showcase cycle / Portfolio.**
  - The long title uses the statement size, with a short giant label word above it if useful.
  - Content blocks sit on the near-charcoal ambient backdrop.
  - Long text and media sit on `--sheet` panels.
- **Certificate check.**
  - Same frame.
  - **Print:** the backdrop, header and footer are hidden; white background; the certificate prints as it does today.
- **Sign-in, sign-up, reset, consent-pending, parent consent, mentor apply, mentor and admin login.**
  - The opaque form panel described above.
  - A silver primary submit button.
  - The giant title is a short word.
  - The parent consent page keeps calm, plain words and a dimmer backdrop (ambient level from the top).

## 8. Fallbacks, performance, access

**Fallback triggers (no live canvas)**

Same list as DESIGN.md §11:
- `prefers-reduced-motion`;
- no WebGL at all;
- ≤ 4 CPU cores or ≤ 4 GB device memory;
- Save-Data;
- 2G/3G.

Reduced motion gets a single still frame if WebGL exists. Everything else on the list gets the **CSS haze**: charcoal with blurred violet and blue radial gradients plus SVG grain, built from `landing.module.css`. The page is fully usable before the canvas starts. The canvas fades in once its first frame is drawn.

**Touch** **(call)**
- On touch devices the band drifts but there is **no wake**.
- Scrolling with a finger would smear ink everywhere, and the solver costs battery.
- The fluid solver is not created at all on touch-only devices.

**Budgets**
- The canvas renders at CSS-pixel resolution, not device pixels, as the clone does.
- The solver runs at its fixed low resolution.
- Rendering pauses when the tab is hidden, when a `Scene3D` canvas is on screen, and when the backdrop is fully dimmed and the pointer is idle for more than 2s. When paused, the last frame is held.
- No three.js in the backdrop.
- Lighthouse mobile performance ≥ 85 on the landing (existing CI gate in DESIGN.md §11).

**Contrast**
- All text meets WCAG AA against what is actually behind it.
- Small text (labels, body) never sits on the band's lit core. In the hero, labels and the intro line sit in the charcoal zones; the band's path is tuned to keep clear of them.
- Below the hero the ambient backdrop is dark enough for body text.
- Checked by sampling backdrop pixels behind every text box (section 9).

**Semantics**
- The canvas is `aria-hidden`.
- The giant titles keep a real `h1`/`h2` with sr-only text, as the clone does.
- Every silver button has a visible focus ring and a 44px hit area.
- The skip link stays.

## 9. How we know it's done

- `npx tsc --noEmit`, `npm run lint` and `npm run build` pass.
- Playwright screenshots at 1440×900 and 390×844 of every route in section 2. They are saved to `docs/design-references/propel-public/` and reviewed by eye against the `/propagande` clone for feel.
- Hero charcoal share: in the 1440×900 landing screenshot (no cursor), at least 60% of pixels are within a small distance of charcoal.
- A stroke test (reuse `.playwright-mcp/stroke-test.js`) shows:
  - the dart;
  - the blue/violet sheen on charcoal;
  - the slit through "PROPEL" healing.
- Contrast sampling: the text boxes on the landing hero and on one form page pass AA.
- Reduced-motion and WebGL-disabled runs show the still frame or CSS haze, with no console errors.
- An app screen (student Home) shows silver primary buttons and no backdrop canvas.
- `/propagande` still renders as before, using the moved engine.

## 10. DESIGN.md updates (part of the work)

- **§1.** Add "two registers":
  - public pages are expressive (live backdrop, giant type, silver tape buttons, reveals);
  - the apps stay quiet.
- **§2:**
  - `--silver` becomes #C0C0C0;
  - add `--silver-sheen` and the band edge shades;
  - primary buttons are silver;
  - highlighter is accents only.
- **§3.** Public-pages exception for uppercase giant titles and labels.
- **§4.** Public-pages exception to the 150ms motion rule (reveals, tape hover, smooth scroll).
- **§11:**
  - the public backdrop is part of the landing hero's 3D/WebGL layer;
  - the one-canvas rule becomes "one *animating* canvas at a time";
  - add the touch rule.

## 11. Left to the builder

- Exact shader numbers:
  - band width and path;
  - edge colours within the section 5.1 rules;
  - the ambient level;
  - how fast the falloff shifts between blue and violet.
- Tune these by eye against screenshots and the 60% charcoal check.
- Order of work. Suggested order:
  1. tokens + buttons;
  2. kit;
  3. shell;
  4. landing;
  5. remaining pages;
  6. DESIGN.md.
- Whether a given page drops Lenis (section 5.5).
- Exact copy of the new header and footer lines, in Propel's voice (DESIGN.md §9).
