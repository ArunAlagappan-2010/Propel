import type { ReactNode } from "react";
import { PublicShell } from "@/components/layout/public-shell";
import s from "./public.module.css";

/**
 * Sign-in, sign-up and the other single-form pages: the form on one opaque
 * panel, centred near the top of the page. The form carries its own
 * heading; nothing else competes with it.
 */
export function FormFrame({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <PublicShell>
      <div className="flex w-full justify-center px-4 pt-10 sm:px-6 sm:pt-20">
        <div className={`${s.panel} w-full p-6 sm:p-8 ${wide ? "max-w-md" : "max-w-sm"}`}>{children}</div>
      </div>
    </PublicShell>
  );
}
