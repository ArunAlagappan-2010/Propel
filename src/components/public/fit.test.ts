import { test } from "node:test";
import assert from "node:assert/strict";
import { fitFontSize } from "./fit.ts";

test("a word measured at 100px is scaled to fill its container", () => {
  assert.equal(fitFontSize(1000, 500, 100), 196);
  assert.equal(fitFontSize(1000, 500, 100, 1), 200);
});

test("an unmeasurable word keeps the measuring size", () => {
  assert.equal(fitFontSize(1000, 0, 100), 100);
});
