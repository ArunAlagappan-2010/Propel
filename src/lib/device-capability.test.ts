import { test } from "node:test";
import assert from "node:assert/strict";
import { isConstrained, probeWebgl, type DeviceEnv } from "./device-capability.ts";

const base: DeviceEnv = { reducedMotion: false, webgl: "webgl2", finePointer: true };

test("an ordinary device is not constrained", () => {
  assert.equal(isConstrained(base), false);
  assert.equal(isConstrained({ ...base, cores: 4 }), false);
  assert.equal(isConstrained({ ...base, effectiveType: "3g" }), false);
});

test("few cores, little memory, Save-Data or 2G mean constrained", () => {
  assert.equal(isConstrained({ ...base, cores: 2 }), true);
  assert.equal(isConstrained({ ...base, memoryGb: 2 }), true);
  assert.equal(isConstrained({ ...base, saveData: true }), true);
  assert.equal(isConstrained({ ...base, effectiveType: "slow-2g" }), true);
  assert.equal(isConstrained({ ...base, effectiveType: "2g" }), true);
});

// A stand-in canvas: records which contexts were asked for and whether the probe let them go.
function fakeCanvas(supports: string[]) {
  const log = { asked: [] as string[], lost: 0 };
  const canvas = {
    getContext(type: string) {
      log.asked.push(type);
      if (!supports.includes(type)) return null;
      return { getExtension: (n: string) => (n === "WEBGL_lose_context" ? { loseContext: () => log.lost++ } : null) };
    },
  };
  return { canvas, log };
}

test("the WebGL probe releases the context it opened", () => {
  const { canvas, log } = fakeCanvas(["webgl2"]);
  assert.equal(probeWebgl(() => canvas), "webgl2");
  assert.equal(log.lost, 1);
});

test("the WebGL probe falls back to WebGL1, then none", () => {
  const one = fakeCanvas(["webgl"]);
  assert.equal(probeWebgl(() => one.canvas), "webgl1");
  assert.equal(one.log.lost, 1);
  const none = fakeCanvas([]);
  assert.equal(probeWebgl(() => none.canvas), "none");
  assert.equal(probeWebgl(() => { throw new Error("no canvas"); }), "none");
});
