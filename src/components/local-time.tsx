"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

const never = () => () => {};

/** False on the server and during hydration, true once the browser has taken over. */
function useInBrowser() {
  return useSyncExternalStore(never, () => true, () => false);
}

/**
 * A moment in the reader's own time zone. The server doesn't know that zone
 * (it runs in UTC), so it sends a labelled UTC time and the browser swaps in
 * the local one.
 */
export function LocalTime({
  at,
  options = { dateStyle: "medium", timeStyle: "short" },
  className,
}: {
  at: string;
  options?: Intl.DateTimeFormatOptions;
  className?: string;
}) {
  const local = useInBrowser();
  const date = new Date(at);
  return (
    <time dateTime={at} className={className}>
      {local
        ? date.toLocaleString([], options)
        : `${date.toLocaleString("en", { ...options, timeZone: "UTC" })} UTC`}
    </time>
  );
}

/** A datetime-local field that starts at `at`, shown in the reader's time zone. */
export function LocalDateTimeInput({
  at,
  ...props
}: { at: string | null } & Omit<React.ComponentProps<"input">, "type" | "defaultValue" | "ref">) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    const d = at ? new Date(at) : null;
    const value = d
      ? new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
      : "";
    input.defaultValue = value;
    input.value = value;
  }, [at]);
  return <input ref={ref} type="datetime-local" {...props} />;
}
