# Public pages restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every Propel public page:
- a live charcoal backdrop with a purple band, blue/violet falloff and a water-cursor wake;
- giant type, silver #C0C0C0 buttons with a tape hover, and scroll reveals.

The apps only get the silver buttons.

**Architecture:**
- A shared kit in `src/components/public/` holds the WebGL backdrop, silver buttons, reveals and smooth scroll. The backdrop is forked from the `/propagande` clone's band shader and runs on the clone's fluid engine, which moves into the kit.
- `PublicShell` and a new `FormFrame` mount the kit, so every public route gets it.
- Pure decision logic (palette rules, device policy, band strength, pause rules, link kinds, the 3D visibility signal) lives in import-free `.ts` modules. These are tested with Node's built-in test runner.

**Tech Stack:**
- Next.js 16.5 App Router, Tailwind 4, shadcn (Base UI);
- raw WebGL2/1 + GLSL 100;
- CSS scroll-driven animations (`animation-timeline`); no smooth-scroll library;
- Node 24 `node --test` with native type stripping;
- Playwright MCP for visual checks;
- Python with OpenCV for image checks.

**Spec:** `docs/superpowers/specs/2026-12-05-public-pages-restyle-design.md`. Its **Amendment** section ("Propel's own take, not a port") wins over the rest of the spec, and over anything in Tasks 1–3 written before it.

## Global Constraints

**Project**
- **No git:** this folder is not a git repository, so there are no commit steps. A task is done when its verification step passes.
- **Next.js docs:** read the relevant guide in `node_modules/next/dist/docs/` before writing route, layout or `next/link` code (AGENTS.md).
- **Deleting files:** send them to the recycle bin, never `rm` (user rule):

  ```powershell
  Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile((Resolve-Path "<path>").Path, 'OnlyErrorDialogs', 'SendToRecycleBin')
  ```

- **Dev server:** `propel-dev` in `.claude/launch.json`, at http://localhost:3000.
- **Screenshots** go to `docs/design-references/propel-public/`.
- **Node tests:**
  - Test files are `*.test.ts` next to the module they test.
  - No enums, namespaces or parameter properties in tested modules (Node only strips types).
  - Runtime imports between tested modules are relative and end in `.ts`. `import type` may use `@/` (it is erased).

**Colour**
- Colours come only from `src/styles/tokens.css`. The backdrop reads token values at runtime.
- `--silver` is `#c0c0c0`. Text on silver is `--silver-ink` `#141417`.
- Band edge shades: hue 225°–275°, HSL lightness ≤ 0.35.

**Brand and assets**
- No Propagande assets in Propel code: nothing under `public/propagande/` or `src/app/propagande/fonts/`. Fonts stay Bricolage Grotesque, Atkinson Hyperlegible Next and IBM Plex Mono.

**Contrast, size and the hero**
- Text contrast ≥ 4.5:1. Large text (≥ 24px, or ≥ 19px bold) needs ≥ 3:1.
- Silver buttons and links have a hit area ≥ 44px tall.
- Landing hero at 1440×900 with no cursor: ≥ 60% of pixels are "charcoal", meaning max(R,G,B) ≤ 56.

**Motion**
- Apps: no backdrop, reveals or glint. Hover is a 150ms change.
- Reduced motion:
  - no smooth scrolling;
  - reveals show at once;
  - the backdrop draws one still frame;
  - no glint; the link underline appears without animating.

**Deliberate deviations from the spec** (record them in DESIGN.md in Task 8):
- The idle pause is **8 s**, not 2 s, so a fading wake is never frozen half-visible. Dye dissipation 0.5/s leaves about 2% after 8 s.
- "Constrained device" means cores < 4, memory < 4 GB, Save-Data, or `2g`/`slow-2g`. This matches `Scene3D`'s existing, commented choice. The spec said ≤ 4 and 2G/3G.
- `--band-edge-violet` is `#401a92`. The spec's ≈`#4B1FA8` has lightness 0.39, which breaks its own ≤ 0.35 rule.
- Giant words on form pages are decorative (`aria-hidden`). The forms keep their own `h1`s, which change with form state ("Check your email").
- A skip link is added. The spec assumed one existed; none does.
- The backdrop finds the hero title through `[data-backdrop-title]`, not a ref, because a ref can't cross from a server page into a client component.
- The page scrollbar stays visible. The clone hid it.

## Review Focus

These are the conditions most likely to bite. Each test is added in the owning task.

1. **Many client-side navigations between public pages.** The backdrop keeps working and the console never says "Too many active WebGL contexts". (Task 5)
2. **Keyboard only.** The skip link moves focus to `main`. Every silver button and link shows a focus ring, and the glint and underline, on focus. (Task 6)
3. **Touch input, including touch laptops.** Touch `pointermove` never draws a wake; a mouse does. A touch-only device builds no fluid solver. (Tasks 3, 5)
4. **Phone width 390.**
   - The hero text passes contrast.
   - The title fits.
   - The header collapses to "Log in" + "Join".
   - The page does not scroll sideways.

   (Task 7)
5. **Resizing the window on the landing page.** The in-shader title re-rasterises and stays on top of the DOM `h1`. (Task 7)

---

### Task 1: Test runner, tokens, silver app buttons

**Files:**
- Modify: `package.json` (scripts)
- Modify: `tsconfig.json` (compilerOptions)
- Modify: `src/styles/tokens.css`
- Modify: `src/components/ui/button.tsx:10-12`
- Create: `src/components/public/palette.ts`
- Create: `src/components/public/palette.test.ts`

**Interfaces:**
- Produces (in `palette.ts`, no imports):
  - `readTokens(css: string): Record<string, string>`: maps every `--name: value;` in the text to its trimmed value, with hex values lower-cased.
  - `hexToRgb01(hex: string): [number, number, number]`
  - `relativeLuminance(hex: string): number` (WCAG)
  - `contrastRatio(a: string, b: string): number`
  - `hueLightness(hex: string): { h: number; l: number }`, where `h` is in degrees 0–360 and `l` is HSL lightness 0–1.
- Produces these new tokens:
  - `--silver-sheen`
  - `--band-edge-blue`
  - `--band-edge-violet`
  - `--band-title`

- [ ] **Step 1: Add the runner.**
  - `package.json` scripts: `"test": "node --test \"src/**/*.test.ts\""`.
  - `tsconfig.json`: `"allowImportingTsExtensions": true`. This is legal because `noEmit` is already true.

- [ ] **Step 2: Write the failing test `palette.test.ts`.** It reads the tokens file with `readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8")` and asserts:

  ```ts
  const t = readTokens(css);
  assert.equal(t["--silver"], "#c0c0c0");
  assert.ok(contrastRatio(t["--silver-ink"], t["--silver"]) >= 4.5);
  assert.match(t["--silver-sheen"], /#8f8f8f/);                     // darkest stop
  assert.ok(contrastRatio("#8f8f8f", t["--paper"]) >= 4.5);         // silver text on charcoal
  assert.ok(contrastRatio(t["--silver-ink"], "#8f8f8f") >= 4.5);    // dark label on darkest sheen
  for (const k of ["--band-edge-blue", "--band-edge-violet"]) {
    const { h, l } = hueLightness(t[k]);
    assert.ok(h >= 225 && h <= 275, `${k} hue ${h}`);
    assert.ok(l <= 0.35, `${k} lightness ${l}`);
  }
  assert.match(t["--band-title"], /^#[0-9a-f]{6}$/);
  ```

  Also add unit asserts:
  - `hexToRgb01("#c0c0c0")[0]` ≈ 0.7529 (±1e-3);
  - `contrastRatio("#ffffff", "#000000")` ≈ 21.

- [ ] **Step 3: Run `npm test`.** Expected: FAIL (the module is missing).

- [ ] **Step 4: Implement `palette.ts`, then set these in `tokens.css`.**
  - `--silver: #c0c0c0;` (update the comment as well)
  - `--silver-sheen: linear-gradient(180deg, #ececec 0%, #c0c0c0 44%, #8f8f8f 51%, #c0c0c0 58%, #dcdcdc 100%);`
  - `--band-edge-blue: #1f2f8c;`
  - `--band-edge-violet: #401a92;`
  - `--band-title: #b37aff;`

- [ ] **Step 5: Change the button variants in `button.tsx`.**
  - `default`: `"bg-(image:--silver-sheen) font-semibold text-silver-ink transition-[filter] duration-150 hover:brightness-110"`
  - `outline`: `"border-silver/50 bg-transparent text-silver hover:bg-smudge aria-expanded:bg-smudge"`

  Leave the other variants alone. The violet `bg-highlighter` uses that remain (dots, current stage) are accents and stay.

- [ ] **Step 6: Verify.**
  - `npm test` passes.
  - `npx tsc --noEmit` and `npm run lint` are clean.
  - Start `propel-dev` and screenshot `/login` at 1440×900 to `t1-login.png`. The "Log in" button is a silver fill with dark text.

### Task 2: Shared device check and 3D-visibility signal

**Files:**
- Create: `src/lib/device-capability.ts`, `src/lib/device-capability.test.ts`
- Create: `src/lib/scene-signal.ts`, `src/lib/scene-signal.test.ts`
- Modify: `src/components/three/scene-3d.tsx:14-40` (replace `canUse3D` body) and the `Scene3D` effects

**Interfaces:**
- `device-capability.ts` produces:

  ```ts
  export type DeviceEnv = { reducedMotion: boolean; webgl: "webgl2" | "webgl1" | "none"; cores?: number; memoryGb?: number; saveData?: boolean; effectiveType?: string; finePointer: boolean };
  export function isConstrained(env: DeviceEnv): boolean;   // saveData || /(^|-)2g$/ || cores < 4 || memoryGb < 4
  export function readDeviceEnv(): DeviceEnv;               // browser only; finePointer = matchMedia("(any-pointer: fine)").matches
  ```

- `scene-signal.ts` produces (module-level `Map<string, boolean>`):

  ```ts
  export function setSceneOnScreen(id: string, on: boolean): void;
  export function anySceneOnScreen(): boolean;
  export function subscribeScenes(cb: (any: boolean) => void): () => void;  // fires only when anySceneOnScreen() flips
  ```

- [ ] **Step 1: Write the failing tests.**
  - `isConstrained` with base env `{ reducedMotion:false, webgl:"webgl2", finePointer:true }`:
    - base → false;
    - `cores:4` → false;
    - `cores:2` → true;
    - `memoryGb:2` → true;
    - `saveData:true` → true;
    - `effectiveType:"slow-2g"` → true;
    - `effectiveType:"3g"` → false.
  - Scene signal, using unique ids and ending with all off:
    1. `set("a",true)` → `any()` true;
    2. `set("b",true); set("a",false)` → true;
    3. `set("b",false)` → false.

    A subscriber records `[true, false]` exactly. Setting the same state twice adds no call.

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.

- [ ] **Step 3: Implement both modules.** `readDeviceEnv` probes `webgl2` and then `webgl` on a throwaway canvas.

- [ ] **Step 4: Update `Scene3D`.**
  - `canUse3D()` becomes `env.webgl === "webgl2" && !env.reducedMotion && !isConstrained(env)` with `env = readDeviceEnv()`.
  - Add `const id = useId()` and an effect that calls `setSceneOnScreen(id, allowed && mounted && inView && tabVisible)`.
  - The effect cleanup calls `setSceneOnScreen(id, false)`.

- [ ] **Step 5: Verify.**
  - `npm test`, `npx tsc --noEmit` and `npm run lint` pass.
  - On `/`, scroll the trail into view and screenshot it to `t2-trail.png`. The 3D trail still renders.

### Task 3: Backdrop policy and the shared fluid engine

**Files:**
- Create: `src/components/public/backdrop-policy.ts`, `src/components/public/backdrop-policy.test.ts`
- Move: `src/components/propagande/fluid.ts` → `src/components/public/fluid.ts` (contents unchanged)
- Modify: `src/components/propagande/gl-field.tsx` (import `Fluid` from `@/components/public/fluid`)

**Interfaces:**
- Consumes: `DeviceEnv`, `isConstrained` (Task 2). `isConstrained` is a runtime import: `../../lib/device-capability.ts`.
- Produces:

  ```ts
  export type BackdropMode = "live" | "still" | "css";
  export const AMBIENT = 0.28;
  export const IDLE_PAUSE_MS = 8000;
  export function backdropMode(env: DeviceEnv): BackdropMode;          // webgl "none" → css; reducedMotion → still; isConstrained → css; else live
  export function wakeEnabled(env: DeviceEnv): boolean;                // backdropMode(env) === "live" && env.finePointer
  export function acceptsPointer(pointerType: string): boolean;        // "mouse" | "pen" → true; "touch" → false
  export function bandStrength(scrollY: number, viewportH: number, calm?: boolean): number;
  export function shouldRender(s: { mode: BackdropMode; tabVisible: boolean; sceneOnScreen: boolean; strength: number; idleMs: number; framesDrawn: number }): boolean;
  export function bandSeconds(nowMs: number): number;                  // module-level origin, set on first call
  ```

  - `bandStrength`:
    - `calm` → `AMBIENT`;
    - otherwise `p = clamp(scrollY / viewportH, 0, 1)` and the result is `1 - (1 - AMBIENT) * p * p * (3 - 2 * p)`.
  - `shouldRender` checks these in order:
    1. `css` → false;
    2. `framesDrawn === 0` → true;
    3. `still` → false;
    4. `!tabVisible || sceneOnScreen` → false;
    5. `strength <= AMBIENT + 1e-3 && idleMs > IDLE_PAUSE_MS` → false;
    6. otherwise true.

- [ ] **Step 1: Write the failing tests.**
  - **`backdropMode`:**
    - `webgl:"none"` → `"css"`;
    - reduced motion with `webgl1` → `"still"`;
    - `cores:2` → `"css"`;
    - base → `"live"`.
  - **`wakeEnabled`:** `finePointer:false` → false.
  - **`acceptsPointer`:** `"touch"` → false; `"mouse"` and `"pen"` → true.
  - **`bandStrength`:**
    - `(0,900)` → 1;
    - `(450,900)` → 0.64 (±1e-9);
    - `(900,900)` → `AMBIENT`;
    - `(5000,900)` → `AMBIENT`;
    - `(0,900,true)` → `AMBIENT`;
    - non-increasing for y = 0, 50, …, 900.
  - **`shouldRender`:** one case per rule above, plus `live` with strength 1 and idle 60 000 → true.
  - **`bandSeconds`:** first call → 0; `bandSeconds(t0 + 1500)` → 1.5.

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.

- [ ] **Step 3: Implement `backdrop-policy.ts`.**

- [ ] **Step 4: Move `fluid.ts` and fix the import in `gl-field.tsx`.** Moving is not deleting, so a plain move is fine.

- [ ] **Step 5: Verify.**
  - `npm test`, `npx tsc --noEmit` and `npm run lint` pass.
  - Run `.playwright-mcp/stroke-test.js` against `/propagande`. The dart and the healing title slit look as before; save to `t3-propagande.png`.

### Task 4: Public kit — silver glint buttons, CSS reveals, BigWord, trail-stop markers

**Files:**
- Create: `src/components/public/link-kind.ts`, `link-kind.test.ts`
- Create: `src/components/public/fit.ts`, `fit.test.ts`
- Create: `src/components/public/silver.tsx` (server-safe: no hooks, no `"use client"`)
- Create: `src/components/public/reveal.tsx` (server-safe)
- Create: `src/components/public/stop.tsx` (server-safe)
- Create: `src/components/public/big-word.tsx` (`"use client"`)
- Create: `src/components/public/public.module.css`
- Modify: `src/app/globals.css`: smooth scrolling for public pages only, `@media (prefers-reduced-motion: no-preference) { html:has([data-public]) { scroll-behavior: smooth; } }`

**Interfaces:**
- `linkKind(href?: string): "internal" | "external" | "button"`:
  - absent → `"button"`;
  - starts with `/` or `#` → `"internal"`;
  - `http(s):`, `mailto:` or `tel:` → `"external"`.
- `fitFontSize(containerW: number, measuredW: number, measuredAt: number, fill = 0.98): number` returns `measuredAt * containerW * fill / measuredW`, or `measuredAt` when `measuredW` ≤ 0.
- `SilverButton(p: SilverProps)` and `SilverLink(p: SilverProps)`, where `SilverProps = { href?: string; type?: "button" | "submit"; className?: string; children: ReactNode }`:
  - an internal path renders `next/link`;
  - `#…` and external links render `<a>`, and external links add `target="_blank" rel="noopener noreferrer"`;
  - otherwise they render `<button type={type ?? "button"}>`.
- `Reveal(p: { children: ReactNode; as?: "div" | "section" | "li" | "p"; className?: string })` adds the `reveal` class. The CSS does the rest.
- `Stop(p: { n: number; name: string; note?: string })` is the trail-stop section marker:
  - a ring, the two-digit number, the name, and an optional note on the right;
  - a thin rule above;
  - `name` is rendered as text, not a heading (sections keep their own headings).
- `BigWord(p: { text: string; as?: "h1" | "h2" | "h3" | "p"; backdrop?: boolean; className?: string })`:
  - renders `<Tag data-big-word>` with `text` as its only content;
  - `as="p"` adds `aria-hidden`; headings stay readable as they are;
  - `backdrop` adds `data-backdrop-title`;
  - `useLayoutEffect` measures the element's `scrollWidth` at `font-size: 100px`, then sets `fitFontSize(parent.clientWidth, w, 100)`;
  - it refits on a `ResizeObserver` of the parent and after `document.fonts.ready`.

**CSS decisions:**
- **`.silverButton`:**
  - `inline-flex`, `min-height: 44px`, padding `0 22px`, `var(--radius-control)`;
  - background `var(--silver-sheen)`, colour `var(--silver-ink)`;
  - 13px, weight 700, uppercase, `letter-spacing: .04em`;
  - `position: relative; overflow: hidden; isolation: isolate`.
  - **Glint (`::after`):** a 105° stripe `linear-gradient(105deg, transparent 40%, color-mix(in oklch, var(--ink) 85%, transparent) 50%, transparent 60%)`, sitting at `translateX(-130%)`. On `:hover` and `:focus-visible` it plays `glint .6s cubic-bezier(.2,.7,.2,1)` to `translateX(130%)`.
  - **Active:** `translateY(1px)`.
- **`.silverLink`:**
  - `inline-flex`, `min-height: 44px`, `align-items: center`;
  - silver text from two background layers with `background-clip: text` and `-webkit-text-fill-color: transparent`: layer 1 is the same glint stripe (size 250%, positioned at 150%); layer 2 is `var(--silver-sheen)`.
  - On hover or focus, layer 1 animates its position to −50% in .6s.
  - **Underline (`::after`):** 1px, `var(--silver)`, at `bottom: 10px`, `scaleX(0)` with `transform-origin: left`. Hover or focus brings it to `scaleX(1)` over .35s.
- **Focus-visible:** `outline: var(--focus-ring)`, offset 4px.
- **`.reveal`:** inside `@supports (animation-timeline: view())` and `@media (prefers-reduced-motion: no-preference)`:
  - `animation: rise linear both; animation-timeline: view(); animation-range: entry 0% entry 55%`;
  - keyframes from `opacity: 0; translate: 0 24px; filter: blur(4px)` to the resting state.
- **`.heroFade`:** under the same guards, `animation: heroOut linear both; animation-timeline: scroll(root); animation-range: 0 100vh`, ending at `opacity: .12; translate: 0 10vh`.
- **`.bigWord`:**
  - Bricolage 800, uppercase, `line-height: .8`, `letter-spacing: -.04em`;
  - `white-space: nowrap`, `display: block`, `color: var(--ink)`;
  - pre-measure fallback `font-size: clamp(3rem, 18vw, 22rem)`.
- **`.stop`:**
  - grid `14px auto 1fr auto`, gap 12px;
  - `border-top: 1px solid var(--rule)`, `padding-top: 16px`;
  - ring: 12px circle with a `2px solid var(--silver)` border;
  - number in `--pencil`; name 13px, weight 700, uppercase, `--ink`; note in `--pencil`.
- **`.statement`:** Bricolage 600, `clamp(1.75rem, 4.4vw, 4rem)`, line-height 1.08, `text-wrap: balance`, `--ink`.
- **`.label`:** 13px, weight 700, uppercase.
- **`.scrim`:** `color-mix(in oklch, var(--paper) 55%, transparent)`.
- **`.panel`:** opaque `var(--sheet)`, `1px solid var(--rule)`, `var(--radius-panel)`.
- **`.skip`:** visually hidden until focused.
- **Reduced motion:** no glint, the underline shows without transition, and no reveal or hero animation.

- [ ] **Step 1: Write the failing tests.**
  - `link-kind.test.ts`: the five cases above.
  - `fit.test.ts`:
    - `fitFontSize(1000, 500, 100)` → 196;
    - `fitFontSize(1000, 500, 100, 1)` → 200;
    - `fitFontSize(1000, 0, 100)` → 100.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL (missing modules).
- [ ] **Step 3: Implement the pure modules, then the components and CSS.**
- [ ] **Step 4: Verify.** `npm test`, `npx tsc --noEmit` and eslint on `src/components/public` pass. Visual checks happen in Task 6.

### Task 5: The backdrop: fresh "trail of light" shader, CSS fallback, mounted on public pages

**Files:**
- Create: `src/components/public/backdrop-shader.ts` (exports `VERT`, `FRAG`)
- Create: `src/components/public/backdrop.tsx` (`"use client"`)
- Modify: `src/components/public/public.module.css` (`backdropCanvas`, `backdropHaze`)
- Modify: `src/app/globals.css` (`[data-gl-title] { color: transparent; }`)
- Modify: `src/components/layout/public-shell.tsx` (root gets `relative isolate`, `data-public`, `id="top"`; mount `<Backdrop />` first)
- Create: `scripts/check-charcoal-share.py`, `.playwright-mcp/backdrop-shot.js`, `.playwright-mcp/propel-stroke-test.js`

**Interfaces:**
- Consumes:
  - `Fluid` from `./fluid`;
  - the Task 3 policy;
  - `readDeviceEnv` (Task 2);
  - `anySceneOnScreen` and `subscribeScenes`;
  - `hexToRgb01`;
  - `[data-backdrop-title]` from `BigWord` (Task 4).
- Produces:
  - `Backdrop({ calm }: { calm?: boolean }): JSX.Element`;
  - the canvas's `data-frames` attribute (frames drawn).

**Shader** (written fresh). Uniforms:
- `uRes`, `uTime`, `uMouse`;
- `uVel`, `uDye`, `uSimTexel`, `uFluid`;
- `uTitle`, `uHasTitle`, `uTitleOffset`;
- `uDark`, `uEdgeA`, `uEdgeB`, `uMid`, `uHi`, `uInk`;
- `uStrength`.

The band is a rising trail of light, in aspect-correct space `p = vec2(uv.x*asp, uv.y)`:

```glsl
vec2 dir = normalize(vec2(1., .62)), nrm = vec2(-dir.y, dir.x);
p += -vel * .05 - dg * .006;                         // the wake drags and refracts the light
float along = dot(p - vec2(.05*asp, .1), dir);
float across = dot(p - vec2(.05*asp, .1), nrm) - (uMouse.y - .5) * .04;
float ts = t * .1;
float meander = .09*sin(along*2.3 - ts*1.6) + .05*sin(along*5.1 + ts*1.1) + (fbm(vec2(along*1.2, ts*.5)) - .5)*.16;
float width = .11 + .035*sin(along*3.7 + ts*1.3);
float d = (across - meander) / width;
float light = exp(-d*d*1.6);
light *= smoothstep(-.2, .35, along) * (1. - smoothstep(asp*1.05, asp*1.35, along));   // emerges from / dissolves into charcoal
light *= .75 + .35*(.5 + .5*sin(across*38. + along*6. + ts*2. + fbm(p*3.)*4.));       // pleats along the ribbon
light = smoothstep(.05, .9, light) * uStrength;
```

**Wake.**
- Dye `r` is ink and `g` is freshness, so `crisp = smoothstep(.16, .5, g/r)`.
- A fresh wake has a crisp contour at 0.09 with a 1–2px rim from the dye gradient.
- A stale wake becomes a soft, lumpy haze.
- Apply `light = mix(light, .3, inside*.85) + rim*.5` *after* `uStrength`, so wakes show at ambient strength too.
- Grain: static per-pixel hash, `v += (g - .5) * (.2 + .25*v)`.
- Add a soft vignette, `v *= 1. - .35*smoothstep(.55, 1.05, length(uv - .5)*1.4)`, which keeps the corners charcoal.

**Colour:**

```glsl
float shift = clamp(.5 + .45*sin(t*.15 + uv.x*2.1 - uv.y*1.3) + length(vel)*6., 0., 1.);
vec3 col = mix(uDark, mix(uEdgeA, uEdgeB, shift), smoothstep(.03, .3, v));
col = mix(col, uMid, smoothstep(.28, .58, v));
col = mix(col, uHi, smoothstep(.55, .95, v));
```

**Title.**
- `cp` is the top-down pixel position. `ta = texture2D(uTitle, (cp - uTitleOffset + jitter - vel*uRes*.045*core) / uRes).a`, where:
  - `jitter` is ±1.3px from a hash, giving a rough edge;
  - `core = smoothstep(.06, .4, dye)`.
- Then `ta *= 1. - smoothstep(.3, .38, dye)*crisp`, which cuts the slit.
- Then `ta *= step(smoothstep(.12, .45, dye)*(1. - crisp)*.4, hash(fc*.73 + 4.1))`, which makes the slit heal through speckle.
- Finally `col = mix(col, uInk, ta)`.

**Component:**
1. **Render.** The server renders `.backdropHaze` (fixed, `inset: 0`, `z-index: -2`) and the canvas (fixed, `inset: 0`, `z-index: -1`, `pointer-events: none`, `aria-hidden`, `opacity: 0`, `transition: opacity .6s`). After mount, `backdropMode(readDeviceEnv())` decides the mode; in `css` mode nothing else starts.
2. **Haze:**
   - background `var(--paper)`;
   - blurred radial gradients of `--violet` (≈40%) laid along the same lower-left → upper-right diagonal, plus `--band-edge-blue` (≈70%) and `--lavender-deep`;
   - SVG grain;
   - static.
3. **Palette.** Read the tokens once and map them to uniforms with `hexToRgb01`:

   | Uniform | Token |
   |---|---|
   | `uDark` | `--paper` |
   | `uEdgeA` | `--band-edge-blue` |
   | `uEdgeB` | `--band-edge-violet` |
   | `uMid` | `--lavender-deep` |
   | `uHi` | `--violet` |
   | `uInk` | `--band-title` |

4. **Title raster.** Each drawn frame, query `[data-backdrop-title]`.
   - Signature: canvas size + the element's width and height + `cs.font` + `cs.letterSpacing`.
   - On a new signature:
     1. clear a canvas-sized 2D canvas;
     2. set `ctx.font = cs.font` and `ctx.letterSpacing = cs.letterSpacing`;
     3. `fillText(text.toUpperCase(), rect.left, baseline)`, where `baseline = rect.top + (lineHeight − (ascent + descent))/2 + ascent`, using the font-box metrics of "H";
     4. upload it;
     5. remember the rect.
   - Otherwise set `uTitleOffset` = current rect's top-left − remembered top-left.
   - Set `data-gl-title` on the element after the first upload; remove it on cleanup.
5. **Pointer.**
   - Create `Fluid.create(gl)` only when `wakeEnabled(env)`.
   - On `pointermove`, skip events where `!acceptsPointer(e.pointerType)`.
   - Stamp splats along the path travelled since the last frame, using the tuned values that define the approved dart:
     - step about every 3px, up to 64 steps;
     - `ease = min(1, dist/10)`;
     - `amount = 0.45*spacing*ease`;
     - force `0.06*(spacing/15)` × velocity in sim cells per second;
     - `splat(x, y, vx, vy, amount, 0.000015, 0.00006)`.
   - Step with `{ curl: 18, velocityDissipation: 1.2, dyeDissipation: 0.5, freshDecay: 2.2, iterations: 16, dyeDiffusion: 28, noise: 30 }` while ink is live. After 3.5 s without strokes, call `clear()` and stop stepping.
6. **Loop.**
   - Smooth the strength each frame: `strength += (bandStrength(scrollY, innerHeight, calm) − strength) * 0.08`.
   - Draw when `shouldRender(...)` is true.
   - Time comes from `bandSeconds(now)`.
   - Update `data-frames` on each draw.
   - Fade the canvas in after the first draw.
7. **Cleanup.** Free the GL resources, then `queueMicrotask(() => { if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext(); })`.

**Check scripts:**
- `check-charcoal-share.py <png> [min=60]` prints `charcoal share: NN.N%` and exits with 1 below `min`. A pixel counts when max(R,G,B) ≤ 56.
- `backdrop-shot.js` runs in a new 1440×900 context. For each of `/how-it-works` and `/`:
  1. go to the page;
  2. wait 2500 ms;
  3. inject `[data-public] > :not(canvas):not([class*=backdrop]) { visibility: hidden !important }`;
  4. save `docs/design-references/propel-public/backdrop-<slug>.png` (slug `landing` for `/`).
- `propel-stroke-test.js` has a `URL` constant. It drags a stroke across the page and saves shots at 0, 300 and 1500 ms.

- [ ] **Step 1: Write the check scripts.** Run `backdrop-shot.js` for a baseline.
- [ ] **Step 2: Implement the shader, component, CSS and shell mount.**
- [ ] **Step 3: Check the charcoal share.** Run `backdrop-shot.js`, then the share check on `backdrop-how-it-works.png`.
  - Expected: ≥ 60%, and the image shows a purple trail rising left to right, blending blue and violet into charcoal.
  - If it's below 60%, tune `width` and the end fades, then re-run.
- [ ] **Step 4: Check the wake.** Run the stroke test on `/how-it-works`. The dart over charcoal leaves an indigo-violet sheen that heals.
- [ ] **Step 5: Check the fallbacks.**
  - With reduced motion emulated, `data-frames` reads the same 1 s apart.
  - With `getContext` stubbed to `null`, the haze shows.
  - Neither run has console errors.
- [ ] **Step 6: Review Focus #1.** Click client-side 20 times between `/how-it-works` and `/projects`. No console message contains "Too many active WebGL contexts", and `data-frames` is still increasing.
- [ ] **Step 7: Review Focus #3.** Touch `pointermove` events leave no wake (`t5-touch.png`); a mouse does.
- [ ] **Step 8: Run the standard checks.** `npm test`, `npx tsc --noEmit` and eslint on the touched dirs pass.

### Task 6: Shell, header, footer, FormFrame, skip link

**Files:**
- Create: `src/components/public/site-header.tsx`, `src/components/public/site-footer.tsx`, `src/components/public/form-frame.tsx`
- Modify: `src/components/layout/public-shell.tsx` (rewrite)
- Modify: the `(auth)` pages (login, signup, signup/parent-email, reset-password, reset-password/confirm, consent-pending)
- Modify: `src/app/mentor/apply/page.tsx`, `mentor/login/page.tsx`, `admin/login/page.tsx`, `(public)/consent/[token]/page.tsx`
- Delete (recycle bin): `src/app/(auth)/layout.tsx`

**Interfaces:**
- `PublicShell({ children, calm = false }: { children: ReactNode; calm?: boolean })`. The `bare` prop is removed, because the landing now uses the normal header. Its root is `<div id="top" data-public className="relative isolate flex min-h-screen flex-col">`, containing:
  - the skip link;
  - `<Backdrop calm={calm} />`;
  - `<SiteHeader />`;
  - `<main id="main" tabIndex={-1} className="flex-1">`;
  - `<SiteFooter />`.
- `SiteHeader()`: a flex row with `justify-between`, `px-4 py-4 sm:px-6`, and the `chrome` class.
  - Left: `<Link href="/" aria-label="Propel home"><Logo animate /></Link>`.
  - Right: `SilverLink`s How it works · Projects · Showcase (hidden below 640px) · Log in, then `SilverButton` "Join" → `/signup`.
- `SiteFooter()`, with the `chrome` class:
  1. `<Stop n={…}>` is not used here. Instead there is a rule, a `statement` "Ready for a real question?", `SilverButton` "Join the next cohort" and `SilverLink` "Become a mentor" (`/mentor/apply`).
  2. A row with:
     - `LogoMark`;
     - sitemap `SilverLink`s How it works · Projects · Showcase · Log in;
     - `© Propel {new Date().getFullYear()}`;
     - `SilverLink href="#top"` "Back to top".
- `FormFrame({ word, children, calm, wide })` renders `PublicShell calm={calm}`, then `<BigWord as="p" text={word} />` above a centred `.panel` (`max-w-sm`, or `max-w-md` when `wide`), padded `p-6 sm:p-8`.

**Words:**

| Page | `word` | Options |
|---|---|---|
| login | "Log in" | |
| signup | "Join" | |
| signup/parent-email | "Parents" | |
| reset-password | "Reset" | |
| reset-password/confirm | "Reset" | |
| consent-pending | "Nearly there" | |
| mentor/apply | "Mentor" | `wide` |
| mentor/login | "Mentor" | |
| admin/login | "Admin" | unlinked |
| consent/[token] | "Parents" | `calm wide` |

- [ ] **Step 1: Read the Next docs** on layouts and route groups (`node_modules/next/dist/docs`). Confirm the root layout takes over when `(auth)/layout.tsx` is removed.
- [ ] **Step 2: Implement.** Switch the pages to `FormFrame`, remove the hand-made wrappers, and remove `bare` from `src/app/page.tsx`'s `PublicShell` usage, so the build stays green before Task 7.
- [ ] **Step 3: Delete `(auth)/layout.tsx`** with the recycle-bin command.
- [ ] **Step 4: Visual check.** Screenshot `/login`, `/signup`, `/mentor/apply` and `/how-it-works` at 1440×900 and 390×844 (`t6-*.png`). Check that:
  - the form sits on the opaque panel;
  - the big word is above it;
  - the header and footer are silver;
  - there is no horizontal overflow.
- [ ] **Step 5: Review Focus #2** on `/how-it-works`.
  1. Tab: the skip link is focused and visible.
  2. Enter: `document.activeElement.id === "main"`.
  3. Tab to the first `SilverLink`: `t6-focus.png` shows the focus ring and the underline.
- [ ] **Step 6: Run the standard checks.** `npm test`, `npx tsc --noEmit` and eslint pass. Submit `/login` empty: its validation still works.

### Task 7: Landing page

**Files:**
- Modify: `src/app/page.tsx`
- Create: `.playwright-mcp/check-text-contrast.js`
- Delete (recycle bin): `src/components/landing/landing.module.css`, once nothing imports it

**Interfaces:**
- Consumes: Task 4 kit, Task 6 `PublicShell`.
- `check-text-contrast.js` (`URL` and viewport constants):
  1. collect the rects and colours of the text elements inside `[data-contrast-scope]`, skipping those inside `.silverButton` or `.panel`;
  2. set all text transparent;
  3. screenshot;
  4. back in the page, draw the screenshot to a 2D canvas;
  5. for each rect, take the 95th-percentile luminance behind it and compute the contrast ratio;
  6. fail below 4.5, or below 3 for large text.

**Page** (today's copy kept):
- **Hero** (`data-contrast-scope`, `.heroFade`, `min-h-[calc(100svh-76px)]`, flex column, `justify-end`, `pb-10`):
  - `<BigWord as="h1" text="Propel" backdrop className="text-[var(--band-title)]" />`;
  - below it, a row with the intro paragraph (max 36rem), `SilverButton` "Join the next cohort" → `/signup` and `SilverLink` "See how it works" → `/how-it-works`;
  - bottom right, a "Scroll" label with a 1px silver line under it.
- **Sections** open with `<Stop n={2} name="The platform" note="Ten weeks, from question to Showcase Day." />` and so on, with the same names and notes as today's section heads. Statements go in `Reveal`; the trail stays as is.
- **"What you get":** ruled rows, each in a `Reveal`.
- **Stage panels:**
  - `scrim`, `min-h-[70svh]`;
  - `<Stop n={i+1} name={`Stage ${i+1} of 5`} />`;
  - `<BigWord as="h3" text={stage.name} />`;
  - the blurb;
  - `SilverLink` "How it works".
- **Mentors:** `Stop`, statement, `SilverButton` "Apply to mentor".

- [ ] **Step 1: Implement the page.** Confirm with `grep -r landing.module src` that nothing else imports `landing.module.css`, then recycle it.
- [ ] **Step 2: Charcoal share.** Run `backdrop-shot.js`, then the share check on `backdrop-landing.png`. Expected: ≥ 60%.
- [ ] **Step 3: Stroke test** on `/` through the title. At 0 ms a thin slit appears in "PROPEL"; by 1500 ms it has healed; the title stays purple.
- [ ] **Step 4: Contrast.** Run `check-text-contrast.js` on `/` at 1440×900 and 390×844. All pass.
- [ ] **Step 5: Review Focus #4 and #5.**
  - At 390: no overflow, the header shows Log in + Join only, and the title fits (`t7-390.png`).
  - Resize 1440 → 1024: the box of purple title pixels lies within the `h1` rect ±4px (`t7-resize.png`).
- [ ] **Step 6: Backdrop pause.** With the trail in view, `data-frames` reads the same 1 s apart; scrolling back up resumes it.
- [ ] **Step 7: Run the standard checks.** `npm test`, `npx tsc --noEmit` and eslint pass. Take full-page shots `landing-1440.png` and `landing-390.png`.

### Task 8: Remaining public pages, DESIGN.md, final sweep

**Files:**
- Modify: `src/app/(public)/how-it-works/page.tsx`
- Modify: `projects/page.tsx`, `projects/[slug]/page.tsx`
- Modify: `showcase/page.tsx`, `showcase/[cycle]/page.tsx`
- Modify: `u/[username]/page.tsx`, `certificates/[code]/page.tsx`
- Modify: `public.module.css` (print rules)
- Modify: `src/app/globals.css` (print body)
- Modify: `docs/DESIGN.md` (§1, §2, §3, §4, §11)

**Page rules:**
- **Short page titles** are `<BigWord as="h1">`: "How it works", "Projects", "Showcase".
- **Long titles** are an `h1.statement` under a decorative `<BigWord as="p">`: "Project", "Showcase", "Portfolio", "Certificate".
- **Sections** open with `Stop`. Content blocks go in `Reveal`.
- **Lists** are ruled rows. The title is a `SilverLink` in the statement size, without uppercase. Team and cycle are `label`s.
- **Long text and media** sit on `.panel`.
- **How it works:**
  - Stop 1 "Five stops": an `ol` of rows (number, stage name in statement size, blurb);
  - Stop 2 "A normal week": a ruled `dl`;
  - Stop 3 "Safe by design" and Stop 4 "What you leave with";
  - CTAs: `SilverButton` "Join the next cohort" and `SilverLink` "Become a mentor".
- **Print:**
  - in the module's `@media print`, hide `.backdropCanvas`, `.backdropHaze`, `.chrome` and `.skip`;
  - in `globals.css`, `@media print { body { background: #fff; background-image: none; } }`;
  - the certificate's own `print:` classes stay.
- **DESIGN.md:**
  - the spec's §10 items;
  - Propel's own motifs: the trail-of-light backdrop, the chrome glint, trail-stop markers, CSS scroll-driven motion with no smooth-scroll library;
  - the "Deliberate deviations" list.

- [ ] **Step 1: Implement the pages.**
- [ ] **Step 2: Screenshot every route** at 1440×900 and 390×844 (`t8-<route>-<w>.png`). Check for no console errors and no overflow, and that empty and not-found states sit inside the frame. Use a real slug from `/projects` if one exists.
- [ ] **Step 3: Contrast.** Run `check-text-contrast.js` on `/how-it-works` at both sizes. All pass.
- [ ] **Step 4: Print.** Emulate print media on a certificate URL or the invalid-code state. Expect a white background and no canvas (`t8-print.png`).
- [ ] **Step 5: Update DESIGN.md.**
- [ ] **Step 6: Final sweep.**
  - `npm test`, `npx tsc --noEmit`, `npm run lint` (baseline only) and `npm run build` pass.
  - `/propagande` still renders (`t8-propagande.png`).
  - With reduced motion and with WebGL off, `/` and `/login` render with no errors.
  - Apps: screenshot `/app` only if the seed or fixture files document a test student account; otherwise grep that no app route imports `public/backdrop` (except through `FormFrame` on mentor and admin login and mentor apply) and report it as not checked visually.
  - Lighthouse: only if the user approves installing it; otherwise report it as not checked.
