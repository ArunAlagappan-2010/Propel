"use client";

import { useState, useTransition } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/components/forms/action-form";

/** Deletes after a second click, since there's no undo. */
export function DeleteButton({ action, name }: { action: () => Promise<FormState>; name: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!asking) {
    return (
      <Button type="button" size="icon-xs" variant="ghost" aria-label={`Delete ${name}`} onClick={() => setAsking(true)}>
        <Trash2 aria-hidden />
      </Button>
    );
  }
  return (
    <span className="flex shrink-0 flex-wrap items-center justify-end gap-1 text-xs">
      {error && <span role="alert" className="text-destructive">{error}</span>}
      <Button
        type="button"
        size="xs"
        variant="destructive"
        autoFocus
        disabled={pending}
        aria-label={`Delete ${name} for good`}
        onClick={() => start(async () => setError((await action())?.error ?? null))}
      >
        {pending ? "Deleting…" : "Delete"}
      </Button>
      <Button type="button" size="xs" variant="ghost" disabled={pending} onClick={() => setAsking(false)}>
        Keep
      </Button>
    </span>
  );
}

export function CheckGoogleButton({ action }: { action: () => Promise<FormState> }) {
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button type="button" size="xs" variant="outline" disabled={pending} onClick={() => start(async () => setState(await action()))}>
        <RefreshCw aria-hidden />
        {pending ? "Checking…" : "Check for changes"}
      </Button>
      <p aria-live="polite" className="text-xs text-pencil empty:-ms-3">
        {state?.error ?? state?.message}
      </p>
    </div>
  );
}
