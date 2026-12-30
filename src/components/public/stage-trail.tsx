"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Stage } from "@/components/landing/stages";
import { buildCrack, type Crack, type Pt } from "./crack-geometry";
import s from "./public.module.css";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Where the crack's growing tip sits, as a share of the screen height. */
const TIP_AT = 0.62;

type Shape = Crack & { w: number; h: number; stops: Pt[] };

/**
 * A list of stages joined top to bottom by a nearly straight glowing crack
 * with depth: a dark fissure, a lit rim, and light from inside.
 * The crack grows as you scroll down and closes as you scroll back up; each
 * stage stays hidden until the crack reaches its dot. On wide screens the
 * stages alternate either side of the crack; on phones they sit to its right.
 *
 * Without JavaScript a plain line joins the stages and every stage shows.
 * With reduced motion the crack is drawn whole and nothing is hidden.
 * The order is real, so it is an ordered list.
 */
export function StageTrail({
  stages: items,
  headingLevel = 3,
}: {
  stages: readonly Stage[];
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const wrap = useRef<HTMLDivElement>(null);
  const [shape, setShape] = useState<Shape | null>(null);

  // Measure the dots and build the crack through them; again on resize.
  useIsoLayoutEffect(() => {
    const root = wrap.current;
    if (!root) return;
    const measure = () => {
      const box = root.getBoundingClientRect();
      const stops = [...root.querySelectorAll<HTMLElement>("[data-dot]")].map((dot): Pt => {
        const r = dot.getBoundingClientRect();
        return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
      });
      if (stops.length < 2) return;
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      const crack = wide ? buildCrack(stops, 34, 4) : buildCrack(stops, 10, 2);
      setShape({ ...crack, w: box.width, h: box.height, stops });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, []);

  // Grow the crack with the scroll position and open stages as it arrives.
  useEffect(() => {
    const root = wrap.current;
    if (!root || !shape) return;
    root.dataset.cracked = "";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const { stops } = shape;
    const layers = stops.slice(1).map((_, k) => [...root.querySelectorAll<SVGPathElement>(`[data-seg="${k}"]`)]);
    const measured = stops.slice(1).map((_, k) => root.querySelector<SVGPathElement>(`[data-measure="${k}"]`)!);
    const lengths = measured.map((p) => p.getTotalLength());
    const splinters = [...root.querySelectorAll<SVGPathElement>("[data-splinter]")];
    const stages = [...root.querySelectorAll<HTMLElement>("[data-stage]")];
    const tip = root.querySelector<SVGCircleElement>("[data-tip]");
    root.dataset.armed = "";
    let raf = 0;

    const update = () => {
      raf = 0;
      const tipY = window.innerHeight * TIP_AT - root.getBoundingClientRect().top;
      let tipAt: DOMPoint | null = null;

      const local = stops.slice(1).map((stop, k) => {
        const from = stops[k][1];
        return clamp01((tipY - from) / Math.max(1, stop[1] - from));
      });
      local.forEach((t, k) => {
        for (const layer of layers[k]) layer.style.strokeDashoffset = String(1 - t);
        if (t > 0 && t < 1) tipAt = measured[k].getPointAtLength(lengths[k] * t);
      });
      for (const sp of splinters) {
        const t = local[Number(sp.dataset.splinter)];
        sp.style.strokeDashoffset = String(1 - clamp01((t - Number(sp.dataset.at)) / 0.25));
      }
      stages.forEach((el, i) => el.toggleAttribute("data-open", tipY >= stops[i][1] - 2));

      if (tip) {
        if (tipAt) {
          const pt = tipAt as DOMPoint;
          tip.setAttribute("cx", String(pt.x));
          tip.setAttribute("cy", String(pt.y));
        }
        tip.style.opacity = tipAt ? "1" : "0";
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      delete root.dataset.armed;
      stages.forEach((el) => el.removeAttribute("data-open"));
    };
  }, [shape]);

  const layer = (cls: string, extra?: Record<string, string>) =>
    shape?.segments.map((d, k) => (
      <path key={k} d={d} pathLength={1} data-seg={k} className={cls} {...extra} />
    ));

  return (
    <div ref={wrap} className={s.trailWrap}>
      {shape && (
        <svg
          className={s.crack}
          width={shape.w}
          height={shape.h}
          viewBox={`0 0 ${shape.w} ${shape.h}`}
          aria-hidden
          focusable="false"
        >
          <defs>
            <filter id="crack-halo" x="-50%" y="-10%" width="200%" height="120%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <filter id="crack-inner" x="-50%" y="-10%" width="200%" height="120%">
              <feGaussianBlur stdDeviation="1.2" />
            </filter>
          </defs>
          {/* Light spilling out of the crack onto the surface. */}
          <g filter="url(#crack-halo)">{layer(s.crackHalo)}</g>
          {/* The fissure itself: a dark gap, offset down-right like a shadow. */}
          <g transform="translate(2 2.4)">
            {layer(s.crackGap)}
            {shape.splinters.map((sp, i) => (
              <path
                key={i}
                d={sp.d}
                pathLength={1}
                data-splinter={sp.segment}
                data-at={sp.at}
                className={s.splinterGap}
                style={{ strokeWidth: sp.width * 2.4 }}
              />
            ))}
          </g>
          {/* The lit upper-left rim of the break. */}
          <g transform="translate(-3 -2.2)">{layer(s.crackRim)}</g>
          {/* Light from deep inside: a soft violet glow and a white-hot seam. */}
          <g filter="url(#crack-inner)">{layer(s.crackGlow)}</g>
          {shape.segments.map((d, k) => (
            <path key={k} d={d} pathLength={1} data-seg={k} data-measure={k} className={s.crackCore} />
          ))}
          {shape.splinters.map((sp, i) => (
            <path
              key={i}
              d={sp.d}
              pathLength={1}
              data-splinter={sp.segment}
              data-at={sp.at}
              className={s.splinterGlow}
              style={{ strokeWidth: sp.width }}
            />
          ))}
          <circle className={s.crackTip} data-tip r="3.5" cx={shape.stops[0][0]} cy={shape.stops[0][1]} />
        </svg>
      )}
      <ol className={s.trail}>
        {items.map((stage, i) => (
          <li key={stage.name} data-stage className={s.trailStage} style={{ gridRow: i + 1 }}>
            <span data-dot className={s.trailDot} aria-hidden />
            <Heading className={s.itemTitle}>{stage.name}</Heading>
            {stage.blurb && <p className={s.body}>{stage.blurb}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
