"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { isConstrained, readDeviceEnv } from "@/lib/device-capability";
import { setSceneOnScreen } from "@/lib/scene-signal";

/**
 * The one wrapper every 3D scene renders through (DESIGN.md §11.3). It decides
 * whether 3D is allowed on this device, mounts the scene only once it scrolls
 * near the viewport, and tells it to pause while off-screen or the tab is
 * hidden. Until (or instead of) the scene, `fallback` shows — a still with the
 * same meaning, so nothing ever depends on WebGL.
 */

export type SceneControl = { active: boolean };

function canUse3D(): boolean {
  if (typeof window === "undefined") return false;
  const env = readDeviceEnv();
  return env.webgl === "webgl2" && !env.reducedMotion && !isConstrained(env);
}

export function Scene3D({
  fallback,
  className,
  children,
}: {
  fallback: ReactNode;
  className?: string;
  children: (control: SceneControl) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const id = useId();

  // Tell the public backdrop a live scene is on screen, so it pauses.
  const live = allowed && mounted && inView && tabVisible;
  useEffect(() => {
    setSceneOnScreen(id, live);
    return () => setSceneOnScreen(id, false);
  }, [id, live]);

  useEffect(() => {
    // Device checks need `window`, so they run after hydration; the fallback
    // is what the server rendered, so there's no mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAllowed(canUse3D());
  }, []);

  useEffect(() => {
    if (!allowed || !ref.current) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setMounted(true);
      },
      { rootMargin: "200px" },
    );
    io.observe(ref.current);
    const onVisibility = () => setTabVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [allowed]);

  return (
    <div ref={ref} className={className} aria-hidden>
      {allowed && mounted ? children({ active: inView && tabVisible }) : fallback}
    </div>
  );
}
