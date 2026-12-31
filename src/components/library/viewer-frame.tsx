"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Maximize2, Minimize2, X } from "lucide-react";
import { buttonVariants, Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The reading pane: a title bar over the file, which can fill the screen. */
export function ViewerFrame({
  title,
  closeHref,
  downloadUrl,
  linkUrl,
  details,
  children,
}: {
  title: string;
  closeHref: string;
  downloadUrl?: string;
  linkUrl?: string;
  details?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [full, setFull] = useState(false);
  const pane = useRef<HTMLElement>(null);

  // On a phone the pane replaces the list, so bring its top into view.
  useEffect(() => {
    if (window.matchMedia("(max-width: 1023px)").matches) window.scrollTo({ top: 0 });
    pane.current?.focus({ preventScroll: true });
  }, [title]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);

  const icon = buttonVariants({ size: "icon-sm", variant: "ghost" });
  return (
    <section
      ref={pane}
      tabIndex={-1}
      aria-label={`Reading ${title}`}
      className={cn(
        "flex min-w-0 flex-col overflow-hidden border border-rule bg-sheet outline-none",
        full
          ? "fixed inset-0 z-50"
          : "h-[calc(100dvh-9rem)] min-h-[26rem] rounded-panel lg:sticky lg:top-24 lg:h-[calc(100dvh-8rem)]",
      )}
    >
      <header className="flex items-center gap-1 border-b border-rule py-1.5 ps-4 pe-2">
        <h2 className="min-w-0 flex-1 truncate font-sans text-sm font-medium text-ink" title={title}>{title}</h2>
        {linkUrl && (
          <a href={linkUrl} target="_blank" rel="noreferrer" className={icon} aria-label="Open the original link">
            <ExternalLink aria-hidden />
          </a>
        )}
        {downloadUrl && (
          <a href={downloadUrl} className={icon} aria-label={`Download ${title}`}>
            <Download aria-hidden />
          </a>
        )}
        <Button size="icon-sm" variant="ghost" aria-label={full ? "Leave full screen" : "Full screen"} onClick={() => setFull(!full)}>
          {full ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
        </Button>
        <Link href={closeHref} scroll={false} className={icon} aria-label="Close">
          <X aria-hidden />
        </Link>
      </header>
      {details && !full && <div className="border-b border-rule px-4 py-2.5">{details}</div>}
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}
