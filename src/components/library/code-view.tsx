"use client";

import { useEffect, useMemo, useState } from "react";
import { CODE_LANGUAGE, extensionOf } from "@/lib/library/kinds";

/** Longer files are still shown, just without colours. */
const MAX_HIGHLIGHT = 200_000;

/** Coloured code. highlight.js escapes the source, so its HTML is safe to insert. */
export function useHighlighted(code: string, language: string | undefined): string | null {
  const [html, setHtml] = useState<{ code: string; html: string } | null>(null);
  useEffect(() => {
    if (!language || code.length > MAX_HIGHLIGHT) return;
    let live = true;
    void import("highlight.js/lib/common").then(({ default: hljs }) => {
      if (!live || !hljs.getLanguage(language)) return;
      setHtml({ code, html: hljs.highlight(code, { language, ignoreIllegals: true }).value });
    });
    return () => {
      live = false;
    };
  }, [code, language]);
  return html?.code === code ? html.html : null;
}

export function CodeView({ text, name }: { text: string; name: string }) {
  const code = useMemo(() => text.replace(/\r\n?/g, "\n").replace(/\n$/, ""), [text]);
  const html = useHighlighted(code, CODE_LANGUAGE[extensionOf(name)]);
  const numbers = useMemo(
    () => Array.from({ length: code.split("\n").length }, (_, i) => i + 1).join("\n"),
    [code],
  );
  return (
    <div tabIndex={0} role="region" aria-label={name} className="h-full overflow-auto bg-paper font-mono text-xs leading-5">
      <div className="flex min-w-max py-3">
        <pre aria-hidden className="sticky left-0 border-r border-rule bg-paper px-3 text-right text-pencil select-none">
          {numbers}
        </pre>
        {html === null ? (
          <pre className="px-4 text-graphite">{code}</pre>
        ) : (
          <pre className="hljs-propel px-4 text-graphite" dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </div>
    </div>
  );
}

/** Prose and plain text: wraps instead of scrolling sideways. */
export function TextView({ text, name }: { text: string; name: string }) {
  return (
    <div tabIndex={0} role="region" aria-label={name} className="h-full overflow-auto p-5">
      <p className="max-w-[46rem] text-sm leading-6 break-words whitespace-pre-wrap text-graphite">{text}</p>
    </div>
  );
}
