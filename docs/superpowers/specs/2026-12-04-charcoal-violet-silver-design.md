# Charcoal, silver and violet re-theme: design

Date: 2026-12-04 · Size: small change (about a day)

## Intent

Give the whole Propel site a darker, sharper look: charcoal black with a visible grain, silver-grey as the
working colour, and a vivid violet (in the spirit of the kinetic-energy glow on the Black Panther suit) used
sparingly for the things that matter. Colour split follows the 60-30-10 rule.

| Share | Colour | Jobs |
| --- | --- | --- |
| 60% | Charcoal black, grainy | Page background, cards, panels, nav |
| 30% | Silver-grey | Text, borders, card edges, primary buttons, icons |
| 10% | Vibranium violet | Next step, active/selected state, focus ring, one soft glow per screen on the key action, the stage trail's current stage |

## Goals

- Every screen (about 40, four audiences) picks up the new palette.
- Violet stays at roughly 10%: never a large fill, never on more than one or two elements in view.
- Text keeps WCAG 2.2 AA contrast (4.5:1 body, 3:1 large text and UI edges).

## Non-goals

- No new layouts, page structures, fonts or copy (that is option 3, a later design round).
- The logo is not recoloured.

## Anti-goals

- A neon, gaming look where violet is everywhere.
- Grain so strong it muddies text or hurts readability.

## Approaches

1. Swap colour values only. Fast, but the 22 components that use purple as a fill would blow past 10%.
2. **Chosen:** value swap plus a pass over the shared component kit, moving fills from purple to silver and keeping
   violet for accent jobs.
3. Full visual redesign with new layouts. Bigger, needs its own mockup round; can still follow later.

## Design

**Palette (starting values, tuned for contrast while building):**

- Charcoal: page `#131315`, cards `#1b1b1f`, hover `#232328`, borders `#34343b`
- Silver-grey: body text `#d4d6dd`, headings `#f2f3f6`, secondary text `#9a9ca8`, primary button `#c7cad3` with
  `#141417` text
- Violet: `#8b3dff` for fills and glows, `#a970ff` for violet text or icons on charcoal, `#5b1fc4` for its shadow
  side; text on violet is white

**Grain:** keep the existing SVG noise layer in `globals.css`, raise its strength slightly for the black ground,
and keep it fixed and non-interactive.

**Where the work lands:**

- `src/styles/tokens.css`: new values; the existing token names stay so components keep working
  (`--highlighter` becomes the violet, `--silver` the silver-grey).
- `src/app/globals.css`: grain strength; a `--glow` token (soft violet box-shadow) for the one key action.
- `src/components/landing/trail-hero.tsx` and `trail-scene.tsx`: replace hard-coded hex colours with the new values.
- Shared kit pass: buttons, cards, inputs, nav, tabs, badges, next-step card, stage trail. Any place where
  `highlighter` is a background fill on more than a small element moves to silver or a charcoal fill with a violet
  edge or marker.
- `docs/DESIGN.md` colour section updated to match.

**Check:** screenshots of landing, student home, team space, mentor home and admin overview, plus an automated
contrast check of the token pairs.

## Left to the builder

Exact tints within each family, glow size, and which element per screen is the "key action", as long as the
10% rule and contrast hold.
