import { test } from "node:test";
import assert from "node:assert/strict";
import type { DeviceEnv } from "@/lib/device-capability";
import {
  AMBIENT,
  IDLE_PAUSE_MS,
  acceptsPointer,
  backdropMode,
  bandSeconds,
  bandStrength,
  frameDue,
  shouldRender,
  wakeEnabled,
} from "./backdrop-policy.ts";

const base: DeviceEnv = { reducedMotion: false, webgl: "webgl2", finePointer: true };

test("mode: no WebGL → css; reduced motion → still; constrained → css; else live", () => {
  assert.equal(backdropMode({ ...base, webgl: "none" }), "css");
  assert.equal(backdropMode({ ...base, reducedMotion: true, webgl: "webgl1" }), "still");
  assert.equal(backdropMode({ ...base, cores: 2 }), "css");
  assert.equal(backdropMode(base), "live");
});

test("the wake needs a live backdrop and a mouse or pen", () => {
  assert.equal(wakeEnabled(base), true);
  assert.equal(wakeEnabled({ ...base, finePointer: false }), false);
  assert.equal(wakeEnabled({ ...base, reducedMotion: true }), false);
  assert.equal(acceptsPointer("touch"), false);
  assert.equal(acceptsPointer("mouse"), true);
  assert.equal(acceptsPointer("pen"), true);
});

test("band strength eases from full to ambient over the first screen", () => {
  assert.equal(bandStrength(0, 900), 1);
  assert.ok(Math.abs(bandStrength(450, 900) - 0.64) < 1e-9);
  assert.equal(bandStrength(900, 900), AMBIENT);
  assert.equal(bandStrength(5000, 900), AMBIENT);
  assert.equal(bandStrength(0, 900, true), AMBIENT);
  let prev = Infinity;
  for (let y = 0; y <= 900; y += 50) {
    const s = bandStrength(y, 900);
    assert.ok(s <= prev, `not increasing at ${y}`);
    prev = s;
  }
});

test("render rules", () => {
  const s = { mode: "live" as const, tabVisible: true, sceneOnScreen: false, strength: 1, idleMs: 0, framesDrawn: 5 };
  assert.equal(shouldRender({ ...s, mode: "css", framesDrawn: 0 }), false);
  assert.equal(shouldRender({ ...s, tabVisible: false, framesDrawn: 0 }), true); // first frame always
  assert.equal(shouldRender({ ...s, mode: "still", framesDrawn: 0 }), true);
  assert.equal(shouldRender({ ...s, mode: "still", framesDrawn: 1 }), false);
  assert.equal(shouldRender({ ...s, tabVisible: false }), false);
  assert.equal(shouldRender({ ...s, sceneOnScreen: true }), false);
  assert.equal(shouldRender({ ...s, strength: AMBIENT, idleMs: IDLE_PAUSE_MS + 1 }), false);
  assert.equal(shouldRender({ ...s, strength: AMBIENT, idleMs: IDLE_PAUSE_MS - 1 }), true);
  assert.equal(shouldRender({ ...s, strength: 1, idleMs: 60000 }), true);
});

test("the band clock starts at the first call and keeps running", () => {
  const t0 = 123456;
  assert.equal(bandSeconds(t0), 0);
  assert.equal(bandSeconds(t0 + 1500), 1.5);
});

test("frames are halved only while nothing is moving", () => {
  assert.equal(frameDue(16, 5000, false), false);
  assert.equal(frameDue(33, 5000, false), true);
  assert.equal(frameDue(8, 100, false), true, "pointer or scroll just moved");
  assert.equal(frameDue(8, 5000, true), true, "ink is still fading");
});
