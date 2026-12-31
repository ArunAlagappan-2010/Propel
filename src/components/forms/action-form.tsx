"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type FormState = { error?: string; ok?: boolean; message?: string } | null;

/**
 * A form bound to a server action that returns `{ error }` or `{ ok }`.
 * Shows the error inline, announces success, and clears itself on success
 * when `resetOnSuccess` is set (React 19 resets uncontrolled fields after an
 * action anyway; this keeps typed text when there's an error).
 */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Saving…",
  successMessage,
  className,
  submitVariant = "default",
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  successMessage?: string;
  className?: string;
  submitVariant?: "default" | "outline" | "secondary";
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={formAction} className={cn("space-y-3", className)}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={submitVariant} disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        <p aria-live="polite" className="text-xs">
          {state?.error && <span className="text-destructive">{state.error}</span>}
          {state?.ok && (state.message ?? successMessage) && (
            <span className="text-pencil">{state.message ?? successMessage}</span>
          )}
        </p>
      </div>
    </form>
  );
}

/** Label + control wrapper with consistent spacing. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-graphite">
        {label}
      </label>
      {children}
      {hint && <p className="text-pencil text-xs">{hint}</p>}
    </div>
  );
}

export const inputClass =
  "w-full rounded-control border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-pencil/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlighter";
