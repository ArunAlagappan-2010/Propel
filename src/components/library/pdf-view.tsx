"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openPdf, type PdfDocument } from "@/lib/library/pdf";

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

/** A PDF, page under page, drawn only as each page comes near the screen. */
export function PdfView({ data, name }: { data: ArrayBuffer; name: string }) {
  const [pdf, setPdf] = useState<PdfDocument | null>(null);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    let doc: PdfDocument | null = null;
    (async () => {
      try {
        // PDF.js takes the buffer over, so it gets a copy.
        doc = await openPdf(data.slice(0));
        const first = (await doc.getPage(1)).getViewport({ scale: 1 });
        if (!live) return void doc.loadingTask.destroy();
        setRatio(first.height / first.width);
        setPdf(doc);
      } catch (e) {
        console.warn("[pdf-view]", e);
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
      void doc?.loadingTask.destroy();
    };
  }, [data]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const step = (by: number) => setZoom((z) => ZOOMS[ZOOMS.indexOf(z) + by] ?? z);
  const pageWidth = Math.floor(Math.min(width, 900) * zoom);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-rule px-3 py-1.5 text-xs text-pencil">
        <span>{pdf ? `${pdf.numPages} page${pdf.numPages === 1 ? "" : "s"}` : failed ? "" : "Opening…"}</span>
        <div className="flex items-center gap-1">
          <Button size="icon-xs" variant="ghost" aria-label="Zoom out" onClick={() => step(-1)} disabled={zoom === ZOOMS[0]}>
            <Minus aria-hidden />
          </Button>
          <span className="w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
          <Button size="icon-xs" variant="ghost" aria-label="Zoom in" onClick={() => step(1)} disabled={zoom === ZOOMS.at(-1)}>
            <Plus aria-hidden />
          </Button>
        </div>
      </div>
      <div ref={scroller} tabIndex={0} role="region" aria-label={name} className="min-h-0 flex-1 overflow-auto bg-smudge p-3">
        {failed && <p className="p-4 text-sm text-graphite">This PDF can&apos;t be opened here. It may be damaged or locked with a password. Try downloading it.</p>}
        {pdf && pageWidth > 0 && (
          <div className="mx-auto flex flex-col gap-3" style={{ width: pageWidth }}>
            {Array.from({ length: pdf.numPages }, (_, i) => (
              <PdfPage key={i} pdf={pdf} number={i + 1} width={pageWidth} ratio={ratio} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PdfPage({ pdf, number, width, ratio }: { pdf: PdfDocument; number: number; width: number; ratio: number }) {
  const holder = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "800px 0px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const el = holder.current;
    if (!near || !el) return;
    let live = true;
    let task: { cancel(): void } | null = null;
    const canvas = document.createElement("canvas");
    (async () => {
      try {
        const page = await pdf.getPage(number);
        if (!live) return;
        const natural = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: width / natural.width });
        const density = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * density);
        canvas.height = Math.floor(viewport.height * density);
        canvas.className = "block h-auto w-full";
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", `Page ${number}`);
        const render = page.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] });
        task = render;
        await render.promise;
        if (!live) return;
        setHeight(viewport.height);
        el.replaceChildren(canvas);
      } catch (e) {
        if (live) console.warn("[pdf-page]", number, e);
      }
    })();
    return () => {
      live = false;
      task?.cancel();
    };
  }, [near, pdf, number, width]);

  return <div ref={holder} className="bg-white shadow-sm" style={{ minHeight: height ?? width * ratio }} />;
}
