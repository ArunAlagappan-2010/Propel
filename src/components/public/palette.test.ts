import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrastRatio, hexToRgb01, hueLightness, readTokens } from "./palette.ts";

const css = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");

test("the action colour is a flat colour, readable with its ink and on the charcoal", () => {
  const t = readTokens(css);
  assert.match(t["--action"], /^#[0-9a-f]{6}$/, "one flat colour, no gradient");
  assert.ok(contrastRatio(t["--action-ink"], t["--action"]) >= 4.5, "label on the button");
  assert.ok(contrastRatio(t["--action"], t["--paper"]) >= 4.5, "action colour as a mark on charcoal");
});

test("the action colour complements the band's violet (roughly opposite hue)", () => {
  const t = readTokens(css);
  const gap = Math.abs(hueLightness(t["--action"]).h - hueLightness(t["--violet"]).h);
  assert.ok(Math.abs(gap - 180) <= 35, `hue gap ${gap.toFixed(0)}°`);
});

test("no silver: the silver and sheen tokens are gone (owner's call)", () => {
  const t = readTokens(css);
  for (const k of ["--silver", "--silver-ink", "--silver-sheen"]) assert.ok(!(k in t), `${k} still defined`);
});

test("band edge shades are blue-to-violet and dark", () => {
  const t = readTokens(css);
  for (const k of ["--band-edge-blue", "--band-edge-violet"]) {
    const { h, l } = hueLightness(t[k]);
    assert.ok(h >= 225 && h <= 275, `${k} hue ${h}`);
    assert.ok(l <= 0.35, `${k} lightness ${l}`);
  }
  assert.match(t["--band-title"], /^#[0-9a-f]{6}$/);
});

test("tokens read as their screen values; later media overrides (print) are ignored", () => {
  const t = readTokens(":root { --ink: #F2F3F6; } @media print { :root { --ink: #000; } }");
  assert.equal(t["--ink"], "#f2f3f6");
});

test("colour maths", () => {
  assert.ok(Math.abs(hexToRgb01("#c0c0c0")[0] - 0.7529) < 1e-3);
  assert.ok(Math.abs(contrastRatio("#ffffff", "#000000") - 21) < 1e-9);
});
