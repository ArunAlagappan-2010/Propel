"use client";

import { useRouter } from "next/navigation";
import { LocalTime } from "@/components/local-time";

export type VersionOption = { id: string; by: string; at: string; href: string };

/** Moves between saved versions of a file. */
export function VersionSelect({ versions, current }: { versions: VersionOption[]; current: string }) {
  const router = useRouter();
  const shown = versions.find((v) => v.id === current) ?? versions[0];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-pencil">
      {versions.length > 1 && (
        <select
          aria-label="Version"
          value={shown.id}
          onChange={(e) => {
            const to = versions.find((v) => v.id === e.target.value);
            if (to) router.push(to.href, { scroll: false });
          }}
          className="rounded-control border border-rule bg-paper px-2 py-1 text-xs text-graphite"
        >
          {versions.map((v, i) => (
            <option key={v.id} value={v.id}>
              {i === 0 ? "Latest version" : `Version ${versions.length - i}`} ({v.by})
            </option>
          ))}
        </select>
      )}
      <span>
        Saved by {shown.by}, <LocalTime at={shown.at} />
      </span>
    </div>
  );
}
