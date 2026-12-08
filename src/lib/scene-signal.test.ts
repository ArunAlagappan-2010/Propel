import { test } from "node:test";
import assert from "node:assert/strict";
import { anySceneOnScreen, setSceneOnScreen, subscribeScenes } from "./scene-signal.ts";

test("any scene on screen tracks every scene", () => {
  setSceneOnScreen("t1-a", true);
  assert.equal(anySceneOnScreen(), true);
  setSceneOnScreen("t1-b", true);
  setSceneOnScreen("t1-a", false);
  assert.equal(anySceneOnScreen(), true);
  setSceneOnScreen("t1-b", false);
  assert.equal(anySceneOnScreen(), false);
});

test("subscribers hear only flips", () => {
  const seen: boolean[] = [];
  const off = subscribeScenes((v) => seen.push(v));
  setSceneOnScreen("t2-a", true);
  setSceneOnScreen("t2-a", true); // same state: no call
  setSceneOnScreen("t2-b", true); // still true: no call
  setSceneOnScreen("t2-a", false);
  setSceneOnScreen("t2-b", false);
  off();
  setSceneOnScreen("t2-c", true); // unsubscribed
  setSceneOnScreen("t2-c", false);
  assert.deepEqual(seen, [true, false]);
});
