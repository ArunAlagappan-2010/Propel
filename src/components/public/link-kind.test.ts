import { test } from "node:test";
import assert from "node:assert/strict";
import { linkKind } from "./link-kind.ts";

test("paths and hashes are internal, schemes are external, no href is a button", () => {
  assert.equal(linkKind("/how-it-works"), "internal");
  assert.equal(linkKind("#main"), "internal");
  assert.equal(linkKind("https://x.y"), "external");
  assert.equal(linkKind("mailto:a@b.c"), "external");
  assert.equal(linkKind(undefined), "button");
});
