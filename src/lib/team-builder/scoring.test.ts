import assert from "node:assert/strict";
import { test } from "node:test";
import { suggestArrangements, teamSizes, type Candidate } from "./scoring.ts";

const people = (n: number): Candidate[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `s${i}`, name: `S${i}`, subjects: ["Physics"], freeSlots: ["Mon-Evening"],
    level: "high", role: null, timezone: "Asia/Kolkata", age: 16,
  }));

test("no team is ever smaller than 3 once there are 3 students", () => {
  for (let n = 3; n <= 200; n++) {
    const sizes = teamSizes(n);
    assert.equal(sizes.reduce((a, b) => a + b, 0), n);
    assert.ok(Math.min(...sizes) >= 3, `${n} students: ${sizes}`);
    assert.ok(Math.max(...sizes) <= (n === 5 ? 5 : 4), `${n} students: ${sizes}`);
  }
});

test("every student is in exactly one team of every option", () => {
  for (const o of suggestArrangements(people(11), 3, 1)) {
    assert.deepEqual(o.arrangement.flat().sort(), people(11).map((p) => p.id).sort());
  }
});
