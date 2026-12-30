"use client";

import { useEffect, useRef } from "react";
import { readDeviceEnv } from "@/lib/device-capability";
import { anySceneOnScreen, subscribeScenes } from "@/lib/scene-signal";
import {
  acceptsPointer,
  backdropMode,
  bandSeconds,
  bandStrength,
  frameDue,
  shouldRender,
  wakeEnabled,
} from "./backdrop-policy";
import { FRAG, VERT } from "./backdrop-shader";
import { Fluid } from "./fluid";
import { hexToRgb01 } from "./palette";
import s from "./public.module.css";

/** Shader colour uniforms and the tokens they come from (tokens.css stays the source). */
const PALETTE = {
  uDark: "--paper",
  uEdgeA: "--band-edge-blue",
  uEdgeB: "--band-edge-violet",
  uMid: "--lavender-deep",
  uHi: "--violet",
  uInk: "--band-title",
} as const;

/**
 * The live charcoal backdrop behind every public page: a rising trail of
 * purple light whose edges blend blue and violet into the charcoal, with a
 * water-like wake behind the mouse. The CSS haze underneath is what the
 * server renders, what constrained devices keep, and what shows until the
 * first frame. `calm` holds the band at its quiet ambient level.
 */
export function Backdrop({ calm = false }: { calm?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const env = readDeviceEnv();
    const mode = backdropMode(env);
    if (mode === "css") return;
    const opts = { antialias: false, alpha: false, preserveDrawingBuffer: false };
    const gl = (canvas.getContext("webgl2", opts) ?? canvas.getContext("webgl", opts)) as WebGLRenderingContext | null;
    if (!gl) return;

    // ---- program and the one full-screen triangle (the fluid solver draws with it too) ----
    const shader = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(prog, 0, "p");
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    const bindQuad = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    bindQuad();

    const u = (n: string) => gl.getUniformLocation(prog, n);
    const root = getComputedStyle(document.documentElement);
    for (const [name, token] of Object.entries(PALETTE)) {
      gl.uniform3fv(u(name), hexToRgb01(root.getPropertyValue(token)));
    }
    gl.uniform1i(u("uTitle"), 1);
    gl.uniform1i(u("uVel"), 2);
    gl.uniform1i(u("uDye"), 3);
    const uRes = u("uRes"), uTime = u("uTime"), uMouse = u("uMouse"), uStrength = u("uStrength");
    const uFluid = u("uFluid"), uSimTexel = u("uSimTexel");
    const uHasTitle = u("uHasTitle"), uTitleOffset = u("uTitleOffset"), uTitleAlpha = u("uTitleAlpha");

    const makeTex = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const bindTex = (unit: number, tex: WebGLTexture | null) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    };
    const empty = makeTex();
    const titleTex = makeTex();

    const fluid = wakeEnabled(env) ? Fluid.create(gl) : null;

    // ---- the hero word, redrawn in WebGL so the wake can cut it ----
    const tcanvas = document.createElement("canvas");
    const tc = tcanvas.getContext("2d") as CanvasRenderingContext2D & { letterSpacing?: string };
    let titleEl: HTMLElement | null = null;
    let titleSig = "";
    let rasterAt = { x: 0, y: 0 };
    const titleOffset = { x: 0, y: 0 };
    let titleAlpha = 0;
    const syncTitle = () => {
      const el = document.querySelector<HTMLElement>("[data-backdrop-title]");
      if (el !== titleEl) {
        titleEl?.removeAttribute("data-gl-title");
        titleEl = el;
        titleSig = "";
      }
      titleAlpha = 0;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const cs = getComputedStyle(el);
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const sig = `${canvas.width}x${canvas.height}|${r.width.toFixed(1)}x${r.height.toFixed(1)}|${font}|${cs.letterSpacing}`;
      if (sig !== titleSig) {
        titleSig = sig;
        if (tcanvas.width !== canvas.width || tcanvas.height !== canvas.height) {
          tcanvas.width = canvas.width;
          tcanvas.height = canvas.height;
        }
        tc.clearRect(0, 0, tcanvas.width, tcanvas.height);
        tc.font = font;
        tc.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
        tc.textBaseline = "alphabetic";
        tc.fillStyle = "#fff"; // alpha mask only; the shader colours it with --band-title
        const m = tc.measureText("H");
        const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize);
        // CSS inline layout: the content area is centred in the line box
        const baseline = r.top + (lh - (asc + desc)) / 2 + asc;
        tc.fillText((el.textContent ?? "").toUpperCase(), r.left, baseline);
        bindTex(1, titleTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tcanvas);
        rasterAt = { x: r.left, y: r.top };
        el.setAttribute("data-gl-title", "");
      }
      titleOffset.x = r.left - rasterAt.x;
      titleOffset.y = r.top - rasterAt.y;
      // follow the DOM word's fade (opacity set on its ancestors by scroll animations)
      let a = 1;
      for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
        a *= parseFloat(getComputedStyle(n).opacity);
      }
      titleAlpha = a;
    };

    // ---- input and page state ----
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const ptr = { x: 0, y: 0, inside: false, moved: false };
    let lastMove = -1e9;
    const onMove = (e: PointerEvent) => {
      if (!acceptsPointer(e.pointerType)) return;
      lastMove = performance.now();
      mouse.tx = e.clientX / window.innerWidth;
      mouse.ty = 1 - e.clientY / window.innerHeight;
      if (!fluid) return;
      ptr.x = e.clientX / canvas.clientWidth;
      ptr.y = 1 - e.clientY / canvas.clientHeight;
      ptr.inside = ptr.x >= 0 && ptr.x <= 1 && ptr.y >= 0 && ptr.y <= 1;
      ptr.moved = true;
    };
    window.addEventListener("pointermove", onMove);

    let tabVisible = document.visibilityState === "visible";
    const onVisibility = () => (tabVisible = document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    let sceneOn = anySceneOnScreen();
    const unsubscribe = subscribeScenes((on) => (sceneOn = on));

    // A resize clears the canvas, and a still frame must follow the page: force a redraw.
    let needFrame = true;
    let scrolled = false;
    const resize = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight));
      fluid?.resize(canvas.width, canvas.height);
      titleSig = "";
      needFrame = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    let lastScroll = -1e9;
    const onScroll = () => {
      scrolled = true;
      lastScroll = performance.now();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    let disposed = false;
    document.fonts?.ready.then(() => {
      if (disposed) return;
      titleSig = "";
      needFrame = true;
    });

    // ---- loop ----
    let strength = bandStrength(window.scrollY, window.innerHeight, calm);
    let frames = 0;
    let lastP: { x: number; y: number } | null = null;
    let lastStroke = -1e9;
    let inkLive = false;
    let lastDraw = -1e9;
    let prev = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.5, (now - prev) / 1000);
      prev = now;
      strength += (bandStrength(window.scrollY, window.innerHeight, calm) - strength) * 0.08;
      const forced = needFrame || (mode === "still" && scrolled);
      const go = shouldRender({
        mode,
        tabVisible,
        sceneOnScreen: sceneOn,
        strength,
        idleMs: now - lastMove,
        framesDrawn: frames,
      });
      if (!forced && !go) return;
      if (!forced && !frameDue(now - lastDraw, now - Math.max(lastMove, lastScroll), inkLive)) return;
      lastDraw = now;
      needFrame = false;
      scrolled = false;
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;

      if (fluid) {
        // stamp along the path the pointer travelled since the last frame
        if (ptr.moved) {
          ptr.moved = false;
          if (ptr.inside && lastP) {
            const dx = ptr.x - lastP.x, dy = ptr.y - lastP.y;
            const dist = Math.hypot(dx * canvas.width, dy * canvas.height);
            // a jump (pointer re-entering, resuming after a pause) is not a stroke
            if (dist > 0.5 && dist < 400) {
              const steps = Math.min(64, Math.max(1, Math.ceil(dist / 3)));
              const sdt = Math.max(dt, 1 / 240);
              const spacing = dist / steps;
              const force = 0.06 * (spacing / 15);
              const vx = (dx / sdt) * fluid.w * force;
              const vy = (dy / sdt) * fluid.h * force;
              // slow drags leave a fainter, shorter dart
              const amount = 0.45 * spacing * Math.min(1, dist / 10);
              for (let i = 1; i <= steps; i++) {
                fluid.splat(lastP.x + (dx * i) / steps, lastP.y + (dy * i) / steps, vx, vy, amount, 0.000015, 0.00006);
              }
              lastStroke = now;
              inkLive = true;
            }
          }
          lastP = ptr.inside ? { x: ptr.x, y: ptr.y } : null;
        }
        if (inkLive) {
          if (now - lastStroke > 3500) {
            fluid.clear();
            inkLive = false;
          } else {
            fluid.step(Math.min(dt, 1 / 30), {
              curl: 18,
              velocityDissipation: 1.2,
              dyeDissipation: 0.5,
              freshDecay: 2.2,
              iterations: 16,
              dyeDiffusion: 28,
              noise: 30,
              time: bandSeconds(now),
            });
          }
        }
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      bindQuad();
      syncTitle();
      bindTex(1, titleTex);
      bindTex(2, fluid ? fluid.velocityTex : empty);
      bindTex(3, fluid ? fluid.dyeTex : empty);
      gl.uniform1f(uFluid, fluid ? 1 : 0);
      if (fluid) gl.uniform2f(uSimTexel, 1 / fluid.w, 1 / fluid.h);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, bandSeconds(now));
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uStrength, strength);
      gl.uniform1f(uHasTitle, titleAlpha > 0 ? 1 : 0);
      gl.uniform2f(uTitleOffset, titleOffset.x, titleOffset.y);
      gl.uniform1f(uTitleAlpha, titleAlpha);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      frames++;
      canvas.dataset.frames = String(frames);
      if (frames === 1) canvas.style.opacity = "1";
    };
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      unsubscribe();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      titleEl?.removeAttribute("data-gl-title");
      fluid?.dispose();
      gl.deleteTexture(empty);
      gl.deleteTexture(titleTex);
      gl.deleteProgram(prog);
      gl.deleteBuffer(buf);
      // StrictMode re-runs this effect on the same, still-attached canvas: keep its context then.
      // A route change detaches it: free the context so navigations never pile them up.
      queueMicrotask(() => {
        if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
      });
    };
  }, [calm]);

  return (
    <>
      <div className={s.backdropHaze} aria-hidden />
      <canvas ref={ref} className={s.backdropCanvas} aria-hidden data-frames="0" />
    </>
  );
}
