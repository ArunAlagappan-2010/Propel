/**
 * Colour helpers shared by the public-page kit and its tests. No imports, so
 * Node's test runner can load it directly (type stripping only).
 */

/** Every `--name: value;` declaration in a CSS text; hex values lower-cased.
 *  The first definition wins: that is the screen value, and later blocks
 *  (the print palette) are overrides. */
export function readTokens(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /(--[\w-]+)\s*:\s*([^;]+);/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    if (m[1] in out) continue;
    const v = m[2].trim();
    out[m[1]] = /^#[0-9a-f]{3,8}$/i.test(v) ? v.toLowerCase() : v;
  }
  return out;
}

/** "#rrggbb" or "#rgb" → [r, g, b] in 0–1. */
export function hexToRgb01(hex: string): [number, number, number] {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** WCAG 2 relative luminance. */
export function relativeLuminance(hex: string): number {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = hexToRgb01(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio, 1–21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** HSL hue (degrees, 0–360) and lightness (0–1). */
export function hueLightness(hex: string): { h: number; l: number } {
  const [r, g, b] = hexToRgb01(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  if (d > 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  return { h: (h + 360) % 360, l };
}
