import { test } from "node:test";
import assert from "node:assert/strict";
import { completeDraft, decodeDraft, encodeDraft } from "./draft.ts";
import { DAYS, SUBJECTS, TIMES_OF_DAY } from "../validation/onboarding.ts";

const full = {
  schoolLevel: "high" as const,
  schoolName: "परीक्षा School",
  timezone: "Asia/Kolkata",
  subjects: ["Physics"],
  curiosity: "Why is the sky blue?",
  hoursPerWeek: 4,
  freeSlots: ["Mon-Morning"],
  preferredRole: "writer" as const,
  goal: "paper",
};

test("answers survive the trip through the cookie", () => {
  assert.deepEqual(completeDraft(decodeDraft(encodeDraft("a", full), "a")), full);
});

test("another student on the same computer never sees them", () => {
  assert.deepEqual(decodeDraft(encodeDraft("a", full), "b"), {});
});

test("a missing or damaged cookie is just an empty draft", () => {
  assert.deepEqual(decodeDraft(undefined, "a"), {});
  assert.deepEqual(decodeDraft("not json", "a"), {});
  assert.deepEqual(decodeDraft(Buffer.from("null").toString("base64url"), "a"), {});
});

test("a half-finished or edited draft doesn't count as complete", () => {
  assert.equal(completeDraft({ ...full, goal: undefined }), null);
  assert.equal(completeDraft({ ...full, hoursPerWeek: 900 }), null);
});

test("the longest possible answers fit in one cookie", () => {
  const longest = encodeDraft("11111111-1111-4111-8111-111111111111", {
    ...full,
    schoolName: "漢".repeat(120),
    curiosity: "漢".repeat(280),
    subjects: SUBJECTS,
    freeSlots: DAYS.flatMap((d) => TIMES_OF_DAY.map((t) => `${d}-${t}`)),
  });
  assert.ok(longest.length < 3800, `${longest.length} bytes`);
});
