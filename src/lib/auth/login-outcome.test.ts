import { test } from "node:test";
import assert from "node:assert/strict";
import { loginOutcome, PROFILE_MISSING_MESSAGE } from "./login-outcome.ts";

test("a real destination is where log-in goes next", () => {
  assert.deepEqual(loginOutcome("/app/onboarding"), { redirectTo: "/app/onboarding" });
  assert.deepEqual(loginOutcome("/mentor"), { redirectTo: "/mentor" });
});

test("being sent back to /login after signing in becomes a message, not a silent loop", () => {
  assert.deepEqual(loginOutcome("/login"), { error: PROFILE_MISSING_MESSAGE });
});
