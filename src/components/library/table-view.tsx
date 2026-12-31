"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Sheet } from "@/lib/library/office";

export function TableView({ sheets, name }: { sheets: Sheet[]; name: string }) {
  const [at, setAt] = useState(0);
  const rows = sheets[at]?.rows ?? [];
  const columns = rows.reduce((n, r) => Math.max(n, r.length), 0);
  return (
    <div className="flex h-full flex-col">
      <div tabIndex={0} role="region" aria-label={name} className="min-h-0 flex-1 overflow-auto">
        {columns ? (
          <table className="border-collapse text-xs text-graphite">
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <th scope="row" className="sticky left-0 border border-rule bg-sheet px-2 py-1 text-right font-normal text-pencil">
                    {i + 1}
                  </th>
                  {Array.from({ length: columns }, (_, c) => (
                    <td key={c} className="max-w-80 truncate border border-rule px-2 py-1 whitespace-pre" title={r[c]}>
                      {r[c] ?? ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-5 text-sm text-pencil">This sheet is empty.</p>
        )}
      </div>
      {sheets.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-t border-rule p-1.5" role="group" aria-label="Sheets">
          {sheets.map((s, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === at}
              onClick={() => setAt(i)}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 text-xs whitespace-nowrap",
                i === at ? "bg-smudge text-ink" : "text-pencil hover:text-graphite",
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
