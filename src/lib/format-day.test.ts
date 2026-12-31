import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDay } from "./format-day.ts";

test("spells the month out and keeps the day", () => {
  assert.equal(formatDay("2027-05-01"), "1 May 2027");
  assert.equal(formatDay("2026-12-31"), "31 December 2026");
});
