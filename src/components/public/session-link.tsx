"use client";

import { useSyncExternalStore } from "react";
import { ActionLink, QuietLink } from "./action";

const never = () => () => {};
const loggedIn = () => /(?:^|;\s*)sb-[^=]*-auth-token(?:\.0)?=[^;]/.test(document.cookie);

/**
 * "Log in", or "My dashboard" for someone already logged in. Read from the
 * browser's cookie so the public pages can stay static; it only picks the
 * words. /login checks the session properly and sends them to their own home.
 */
export function SessionLink({ quiet = false }: { quiet?: boolean }) {
  const known = useSyncExternalStore(never, loggedIn, () => false);
  const label = known ? "My dashboard" : "Log in";
  return quiet ? <QuietLink href="/login">{label}</QuietLink> : <ActionLink href="/login">{label}</ActionLink>;
}
