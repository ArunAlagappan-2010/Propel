import { test } from "node:test";
import assert from "node:assert/strict";
import { isStrayAuthLink, safeNext } from "./confirm-link.ts";
import { authErrorMessage } from "./error-message.ts";
import { siteUrl } from "../site-url.ts";

test("a one-time code that lands on the home page is recognised", () => {
  assert.equal(isStrayAuthLink("/", new URLSearchParams("code=abc")), true);
  assert.equal(isStrayAuthLink("/", new URLSearchParams("error_code=otp_expired")), true);
  assert.equal(isStrayAuthLink("/", new URLSearchParams("utm_source=x")), false);
  assert.equal(isStrayAuthLink("/projects", new URLSearchParams("code=abc")), false);
});

test("next only ever points at this site", () => {
  assert.equal(safeNext("/reset-password/confirm"), "/reset-password/confirm");
  assert.equal(safeNext("/app?x=1"), "/app?x=1");
  for (const bad of [null, "", "https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "/..//evil.test"]) {
    assert.equal(safeNext(bad), null, String(bad));
  }
});

test("email links never contain 'undefined'", () => {
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://a.test/" }), "https://a.test");
  assert.equal(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "b.vercel.app" }), "https://b.vercel.app");
  assert.equal(siteUrl({}), "http://localhost:3000");
});

test("a failed send and an unconfirmed email are explained", () => {
  assert.match(authErrorMessage({ code: "unexpected_failure", message: "Error sending confirmation email" }), /wasn't created/);
  assert.match(authErrorMessage({ code: "email_not_confirmed", message: "x" }), /Confirm your email/);
  assert.equal(authErrorMessage({ message: "Something else" }), "Something else");
});
