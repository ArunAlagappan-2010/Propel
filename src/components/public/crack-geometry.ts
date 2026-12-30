/**
 * Geometry for the stage crack: a gently uneven fissure running down through
 * one point per stage, with one short splinter between each pair. Built in pixel
 * space from the stages' measured positions, so it always lands on the dots.
 *
 * Seeded, so the same layout always cracks the same way.
 */

export type Pt = readonly [number, number];
export type Splinter = { segment: number; at: number; d: string; width: number };
export type Crack = { segments: string[]; splinters: Splinter[] };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const path = (pts: Pt[]) =>
  pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");

/** One stretch between two stops: a soft kink every ~48px, never a sharp one. */
function jag(a: Pt, b: Pt, rand: () => number, amp: number): Pt[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const kinks = Math.max(3, Math.round(len / 48));
  const pts: Pt[] = [a];
  for (let i = 1; i <= kinks; i++) {
    const t = (i + (rand() - 0.5) * 0.6) / (kinks + 1);
    const side = i % 2 ? 1 : -1;
    // Ease the offset to nothing near each stop so the crack meets the dot.
    const taper = Math.sin(Math.PI * t);
    const off = side * amp * taper * (0.4 + rand() * 0.6);
    pts.push([a[0] + dx * t + nx * off, a[1] + dy * t + ny * off]);
  }
  pts.push(b);
  return pts;
}

/** A splinter: leaves the crack sideways, drifts downward, wanders a little. */
function splinter(from: Pt, angle: number, length: number, rand: () => number): Pt[] {
  const pts: Pt[] = [from];
  let [x, y] = from;
  let a = angle;
  const steps = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < steps; i++) {
    a += (rand() - 0.5) * 0.8;
    const step = (length / steps) * (0.7 + rand() * 0.6);
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
    pts.push([x, y]);
  }
  return pts;
}

/**
 * @param stops  one point per stage, top to bottom
 * @param reach  how far a splinter may travel sideways before it would
 *               reach the stage text
 * @param amp    how far the crack zigzags either side of a straight line
 */
export function buildCrack(stops: Pt[], reach: number, amp = 4, seed = 1607): Crack {
  const rand = rng(seed);
  const segments: string[] = [];
  const splinters: Splinter[] = [];

  for (let k = 0; k < stops.length - 1; k++) {
    const pts = jag(stops[k], stops[k + 1], rand, amp);
    segments.push(path(pts));

    const idx = Math.round((0.35 + rand() * 0.3) * (pts.length - 1));
    const right = k % 2 === 0;
    // Sideways, tilted downward, the way a crack runs as it spreads.
    const angle = right ? 0.35 + rand() * 0.5 : Math.PI - 0.35 - rand() * 0.5;
    const length = reach * (0.6 + rand() * 0.4);
    splinters.push({
      segment: k,
      at: idx / (pts.length - 1),
      d: path(splinter(pts[idx], angle, length, rand)),
      width: 1.2,
    });
  }
  return { segments, splinters };
}
