/**
 * Which 3D scenes are on screen right now. Scene3D reports here and the
 * public backdrop listens, so only one canvas animates at a time.
 * No runtime imports, so Node's test runner can load it directly.
 */

const scenes = new Map<string, boolean>();
const listeners = new Set<(any: boolean) => void>();
let last = false;

export function anySceneOnScreen(): boolean {
  for (const on of scenes.values()) if (on) return true;
  return false;
}

export function setSceneOnScreen(id: string, on: boolean): void {
  if (on) scenes.set(id, true);
  else scenes.delete(id);
  const now = anySceneOnScreen();
  if (now === last) return;
  last = now;
  listeners.forEach((cb) => cb(now));
}

/** Fires only when anySceneOnScreen() flips. Returns an unsubscribe. */
export function subscribeScenes(cb: (any: boolean) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
