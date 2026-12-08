/**
 * What this device can afford, decided in one place for every WebGL layer
 * (the 3D scenes and the public-page backdrop). DESIGN.md §11.1.
 * No runtime imports, so Node's test runner can load it directly.
 */

export type DeviceEnv = {
  reducedMotion: boolean;
  webgl: "webgl2" | "webgl1" | "none";
  cores?: number;
  memoryGb?: number;
  saveData?: boolean;
  effectiveType?: string;
  /** a mouse or pen is available (`(any-pointer: fine)`) */
  finePointer: boolean;
};

/**
 * Too weak or too metered for live WebGL. Below 4 cores / 4 GB rather than
 * "4 or fewer": many ordinary laptops report exactly 4 and run fine. Only 2G
 * counts as slow; plenty of fast connections report "3g".
 */
export function isConstrained(env: DeviceEnv): boolean {
  if (env.saveData) return true;
  if (env.effectiveType && /(^|-)2g$/.test(env.effectiveType)) return true;
  if (env.cores && env.cores < 4) return true;
  if (env.memoryGb && env.memoryGb < 4) return true;
  return false;
}

type ProbeCanvas = {
  getContext(type: string): { getExtension(name: string): unknown } | null;
};

/**
 * Which WebGL the browser offers. Opens a context only to ask, then lets it
 * go at once: browsers cap live contexts (~16) and drop the oldest past that.
 */
export function probeWebgl(makeCanvas: () => ProbeCanvas): DeviceEnv["webgl"] {
  try {
    const c = makeCanvas();
    for (const [type, kind] of [["webgl2", "webgl2"], ["webgl", "webgl1"]] as const) {
      const gl = c.getContext(type);
      if (!gl) continue;
      (gl.getExtension("WEBGL_lose_context") as { loseContext(): void } | null)?.loseContext();
      return kind;
    }
  } catch {
    /* no canvas, no WebGL */
  }
  return "none";
}

// Support can't change during a visit, so probe once per page load.
let webglSupport: DeviceEnv["webgl"] | undefined;

/** Browser only. */
export function readDeviceEnv(): DeviceEnv {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  webglSupport ??= probeWebgl(() => document.createElement("canvas") as unknown as ProbeCanvas);
  const webgl = webglSupport;
  return {
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    webgl,
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    saveData: nav.connection?.saveData,
    effectiveType: nav.connection?.effectiveType,
    finePointer: window.matchMedia("(any-pointer: fine)").matches,
  };
}
