import type { ReactNode } from "react";
import s from "./public.module.css";

/**
 * The top of an inner public page, in the quiet register: a light display
 * title, an optional line of plain meta (who, when) and an intro. No giant
 * words; the landing hero is the only loud thing on the site. Inner pages
 * keep the backdrop at its ambient strength; the intro and meta still sit
 * in a soft charcoal pool wherever the band runs behind them.
 */
export function PageHead({
  title,
  meta,
  intro,
  children,
}: {
  title: ReactNode;
  meta?: ReactNode;
  intro?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header data-contrast-scope className="flex flex-col gap-5 px-4 pt-14 sm:px-6 sm:pt-24">
      <h1 className={`${s.pageTitle} max-w-4xl`}>{title}</h1>
      {meta ? <p className={`${s.meta} ${s.legible} max-w-[40rem]`}>{meta}</p> : null}
      {intro ? <p className={`${s.intro} ${s.legible} max-w-[38rem]`}>{intro}</p> : null}
      {children}
    </header>
  );
}

/** A titled section of an inner page: a plain heading, an optional note, the content. */
export function PageSection({
  id,
  title,
  note,
  className,
  children,
}: {
  id: string;
  title: ReactNode;
  note?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={className ? `flex flex-col gap-8 ${className}` : "flex flex-col gap-8"}>
      <div className="flex flex-col gap-2">
        <h2 id={id} className={s.sectionTitle}>
          {title}
        </h2>
        {note ? <p className={s.meta}>{note}</p> : null}
      </div>
      {children}
    </section>
  );
}
