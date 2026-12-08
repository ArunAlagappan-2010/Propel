import Link from "next/link";
import type { ReactNode } from "react";
import { linkKind } from "./link-kind";
import s from "./public.module.css";

/**
 * Actions for the public pages. The button is a flat block of highlighter
 * lime (--action) with charcoal text; the header's links are small capitals
 * that draw a lime underline on hover or focus. No sheen, no glint.
 * Below the hero, links are sentence case with a violet underline
 * (TextLink), or bare until hovered in the footer (QuietLink).
 * Server-safe: no hooks, no handlers. A client caller that needs onClick
 * wraps these in its own component.
 */
export type ActionProps = {
  href?: string;
  type?: "button" | "submit";
  className?: string;
  children: ReactNode;
};

function Action({ base, href, type, className, children }: ActionProps & { base: string }) {
  const cls = className ? `${base} ${className}` : base;
  const label = <span className={s.actionLabel}>{children}</span>;
  const kind = linkKind(href);
  if (kind === "button") {
    return (
      <button type={type ?? "button"} className={cls}>
        {label}
      </button>
    );
  }
  if (kind === "external") {
    return (
      <a href={href} className={cls} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  }
  if (href!.startsWith("#")) {
    return (
      <a href={href} className={cls}>
        {label}
      </a>
    );
  }
  return (
    <Link href={href!} className={cls}>
      {label}
    </Link>
  );
}

/** Solid lime block: the one main action in a view. */
export function ActionButton(p: ActionProps) {
  return <Action base={s.actionButton} {...p} />;
}

/** Text link with a drawn lime underline. */
export function ActionLink(p: ActionProps) {
  return <Action base={s.actionLink} {...p} />;
}

/** Sentence-case link in running content, underlined in violet. */
export function TextLink(p: ActionProps & { href: string }) {
  return <Action base={s.textLink} {...p} />;
}

/** Footer link: light text, a violet underline only on hover or focus. */
export function QuietLink(p: ActionProps & { href: string }) {
  return <Action base={s.quietLink} {...p} />;
}
