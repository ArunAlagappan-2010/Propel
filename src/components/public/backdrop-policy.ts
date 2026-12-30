/**
 * Decisions for the public-page backdrop, kept apart from WebGL so they can
 * be tested: which mode to run in, when the cursor wake is allowed, how
 * strong the band is at a scroll position, and when a frame is worth drawing.
 */
import type { DeviceEnv } from "@/lib/device-capability";
import { isConstrained } from "../../lib/device-capability.ts";

export type BackdropMode = "live" | "still" | "css";

/** Band light once you've scrolled past the first screen. */
export const AMBIENT = 0.28;
/** Pointer idle this long at ambient strength → stop drawing (the wake has faded by then). */
export const IDLE_PAUSE_MS = 8000;

export function backdropMode(env: DeviceEnv): BackdropMode {
  if (env.webgl === "none") return "css";
  if (env.reducedMotion) return "still";
  if (isConstrained(env)) return "css";
  return "live";
}

export function wakeEnabled(env: DeviceEnv): boolean {
  return backdropMode(env) === "live" && env.finePointer;
}

/** Touch never draws a wake: a finger scrolling would smear ink everywhere. */
export function acceptsPointer(pointerType: string): boolean {
  return pointerType === "mouse" || pointerType === "pen";
}

export function bandStrength(scrollY: number, viewportH: number, calm = false): number {
  if (calm) return AMBIENT;
  const p = Math.min(1, Math.max(0, scrollY / Math.max(1, viewportH)));
  return 1 - (1 - AMBIENT) * p * p * (3 - 2 * p);
}

export function shouldRender(s: {
  mode: BackdropMode;
  tabVisible: boolean;
  sceneOnScreen: boolean;
  strength: number;
  idleMs: number;
  framesDrawn: number;
}): boolean {
  if (s.mode === "css") return false;
  if (s.framesDrawn === 0) return true;
  if (s.mode === "still") return false;
  if (!s.tabVisible || s.sceneOnScreen) return false;
  if (s.strength <= AMBIENT + 1e-3 && s.idleMs > IDLE_PAUSE_MS) return false;
  return true;
}

/**
 * The band drifts slowly, so with no pointer, scroll or ink moving, 30 frames
 * a second look the same as 60 or 120 at a fraction of the GPU and battery.
 */
export function frameDue(sinceDrawMs: number, sinceInputMs: number, inkLive: boolean): boolean {
  return inkLive || sinceInputMs < 1000 || sinceDrawMs >= 30;
}

let origin: number | null = null;

/** Seconds on the band's clock. Module-level, so moving between public pages
 *  continues the drift instead of restarting it. */
export function bandSeconds(nowMs: number): number {
  if (origin === null) origin = nowMs;
  return (nowMs - origin) / 1000;
}
