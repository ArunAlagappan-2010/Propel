"use server";

import { cookies } from "next/headers";
import { ADMIN_BROWSER_COOKIE, ADMIN_CHECK_DAYS } from "@/lib/auth/admin-check";
import { createClient } from "@/lib/supabase/server";

/** Called right after a correct code. The database refuses without one. */
export async function rememberBrowserAction(): Promise<void> {
  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("trust_admin_browser");
  if (error || !token) {
    // Not remembered: the next log-in asks for a code, as it would elsewhere.
    console.error("[remember-browser]", error?.message);
    return;
  }
  (await cookies()).set(ADMIN_BROWSER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_CHECK_DAYS * 24 * 60 * 60,
  });
}
