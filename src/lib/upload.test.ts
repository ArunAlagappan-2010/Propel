import { test } from "node:test";
import assert from "node:assert/strict";
import { isProjectPath, storagePathFor } from "./upload.ts";

const ID = "d0ba75eb-b3f5-4e39-986e-75e605d46212";

test("upload paths stay inside the project's folder", () => {
  assert.equal(storagePathFor(ID, "my notes (1).pdf", 5), `${ID}/5-my_notes_1_.pdf`);
  assert.ok(isProjectPath(ID, storagePathFor(ID, "../../etc/passwd", 5)));
  assert.ok(isProjectPath(ID, storagePathFor(ID, "slides.pdf", 5, "showcase-")));
});

test("another project's file can't be recorded", () => {
  assert.equal(isProjectPath(ID, "someone-else/5-a.pdf"), false);
  assert.equal(isProjectPath(ID, `${ID}/../other/a.pdf`), false);
  assert.equal(isProjectPath(ID, ID), false);
});
