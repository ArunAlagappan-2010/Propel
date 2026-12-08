"use client";

import { useLayoutEffect, useRef, type ElementType } from "react";
import { fitFontSize } from "./fit";
import s from "./public.module.css";

/**
 * One giant word that spans its container's width. Measured once at 100px
 * and scaled; refitted when the container changes width or the fonts load.
 * Headings stay readable as they are; `as="p"` is decoration (aria-hidden).
 * `backdrop` lets the public backdrop redraw it in WebGL so the cursor's
 * wake can cut through it. The fitted size is also published on the parent
 * as `--big-word-size`.
 */
export function BigWord({
  text,
  as = "p",
  backdrop,
  className,
}: {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  backdrop?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    let lastW = -1;
    const fit = (force = false) => {
      const cs = getComputedStyle(parent);
      const w = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (!force && w === lastW) return;
      lastW = w;
      el.style.fontSize = "100px";
      const measured = el.getBoundingClientRect().width;
      const size = `${fitFontSize(w, measured, 100)}px`;
      el.style.fontSize = size;
      // siblings can size themselves against the word (FormFrame's panel overlaps it)
      parent.style.setProperty("--big-word-size", size);
    };
    fit(true);
    document.fonts?.ready.then(() => fit(true));
    const ro = new ResizeObserver(() => fit());
    ro.observe(parent);
    return () => ro.disconnect();
  }, [text]);

  const Tag = as as ElementType;
  return (
    <Tag
      ref={ref}
      className={className ? `${s.bigWord} ${className}` : s.bigWord}
      data-big-word=""
      data-backdrop-title={backdrop ? "" : undefined}
      aria-hidden={as === "p" ? true : undefined}
    >
      {text}
    </Tag>
  );
}
