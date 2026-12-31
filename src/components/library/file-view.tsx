"use client";

import { useEffect, useState } from "react";
import { viewKind, type ViewKind } from "@/lib/library/kinds";
import type { Sheet } from "@/lib/library/office";
import type { Cell } from "@/lib/library/notebook";
import { CodeView, TextView, useHighlighted } from "./code-view";
import { PdfView } from "./pdf-view";
import { SandboxedHtml } from "./sandboxed-html";
import { TableView } from "./table-view";

type Content =
  | { as: "pdf"; data: ArrayBuffer }
  | { as: "html"; html: string }
  | { as: "code" | "text"; text: string }
  | { as: "sheets"; sheets: Sheet[] }
  | { as: "slides"; slides: string[] }
  | { as: "notebook"; language: string; cells: Cell[] }
  | { as: "nothing" };

/** More text than this would freeze the page; the rest is in the download. */
const MAX_SHOWN = 1_000_000;

/** The browser shows these itself from the address. */
const DIRECT: ViewKind[] = ["image", "video", "audio"];

async function load(url: string, name: string): Promise<Content> {
  const kind = viewKind(name);
  if (kind === "other") return { as: "nothing" };
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Got ${res.status}`);
  if (kind === "pdf") return { as: "pdf", data: await res.arrayBuffer() };
  if (kind === "word") {
    const { default: mammoth } = await import("mammoth");
    return { as: "html", html: (await mammoth.convertToHtml({ arrayBuffer: await res.arrayBuffer() })).value };
  }
  if (kind === "sheet") {
    const { readSheets } = await import("@/lib/library/office");
    return { as: "sheets", sheets: await readSheets(await res.arrayBuffer()) };
  }
  if (kind === "slides") {
    const { readSlides } = await import("@/lib/library/office");
    return { as: "slides", slides: await readSlides(await res.arrayBuffer()) };
  }
  const text = (await res.text()).slice(0, kind === "notebook" ? undefined : MAX_SHOWN);
  if (kind === "notebook") {
    const { readNotebook } = await import("@/lib/library/notebook");
    return { as: "notebook", ...readNotebook(text) };
  }
  if (kind === "markdown") {
    const { marked } = await import("marked");
    return { as: "html", html: await marked.parse(text) };
  }
  if (kind === "table") {
    const { readCsv } = await import("@/lib/library/csv");
    return { as: "sheets", sheets: [{ name, rows: readCsv(text, /\.tsv$/i.test(name) ? "\t" : ",") }] };
  }
  return { as: kind === "code" ? "code" : "text", text };
}

/** Shows a stored file for reading, whatever it is. */
export function FileView({ url, name }: { url: string; name: string }) {
  const [state, setState] = useState<{ url: string; content?: Content; failed?: boolean } | null>(null);
  const kind = viewKind(name);
  const direct = DIRECT.includes(kind);

  useEffect(() => {
    if (direct) return;
    let live = true;
    load(url, name).then(
      (content) => live && setState({ url, content }),
      (e) => {
        console.warn("[file-view]", name, e);
        if (live) setState({ url, failed: true });
      },
    );
    return () => {
      live = false;
    };
  }, [url, name, direct]);

  if (kind === "image") {
    return (
      <div className="flex h-full items-center justify-center overflow-auto bg-smudge p-3">
        {/* A short-lived private address: next/image would cache it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={name} className="max-h-full max-w-full object-contain" />
      </div>
    );
  }
  if (kind === "video") return <video src={url} controls className="h-full w-full bg-black" />;
  if (kind === "audio") {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <audio src={url} controls className="w-full max-w-md" />
      </div>
    );
  }

  if (state?.url !== url) return <Note>Opening…</Note>;
  if (state.failed || !state.content) {
    return <Note>This file can&apos;t be opened here. It may be damaged. Try downloading it.</Note>;
  }
  const c = state.content;
  switch (c.as) {
    case "pdf":
      return <PdfView data={c.data} name={name} />;
    case "html":
      return <SandboxedHtml html={c.html} title={name} />;
    case "code":
      return <CodeView text={c.text} name={name} />;
    case "text":
      return <TextView text={c.text} name={name} />;
    case "sheets":
      return <TableView sheets={c.sheets} name={name} />;
    case "slides":
      return (
        <ol tabIndex={0} aria-label={name} className="h-full space-y-3 overflow-auto p-4">
          {c.slides.map((text, i) => (
            <li key={i} className="rounded-control border border-rule bg-paper p-4">
              <p className="text-xs text-pencil">Slide {i + 1}</p>
              <p className="mt-1 text-sm break-words whitespace-pre-wrap text-graphite">{text || "No text on this slide."}</p>
            </li>
          ))}
        </ol>
      );
    case "notebook":
      return (
        <ol tabIndex={0} aria-label={name} className="h-full space-y-4 overflow-auto p-4">
          {c.cells.map((cell, i) => (
            <NotebookCell key={i} cell={cell} language={c.language} />
          ))}
        </ol>
      );
    default:
      return <Note>There&apos;s no preview for this kind of file. Download it to open it.</Note>;
  }
}

function NotebookCell({ cell, language }: { cell: Cell; language: string }) {
  const html = useHighlighted(cell.source, cell.type === "code" ? language : undefined);
  if (cell.type === "markdown") {
    return <li className="max-w-[46rem] text-sm break-words whitespace-pre-wrap text-graphite">{cell.source}</li>;
  }
  const code = "overflow-x-auto rounded-control border border-rule bg-paper p-3 font-mono text-xs leading-5 text-graphite";
  return (
    <li className="space-y-2">
      {html === null ? (
        <pre className={code}>{cell.source}</pre>
      ) : (
        <pre className={`hljs-propel ${code}`} dangerouslySetInnerHTML={{ __html: html }} />
      )}
      {cell.outputs.map((o, i) => (
        <pre key={i} className="overflow-x-auto px-3 font-mono text-xs leading-5 text-pencil">{o}</pre>
      ))}
      {cell.images.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={src} alt={`Output ${i + 1}`} className="max-w-full bg-white" />
      ))}
    </li>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="p-6 text-sm text-graphite">{children}</p>;
}
