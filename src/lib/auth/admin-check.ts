import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

/** Holds this browser's token after an authenticator code, for 30 days. */
export const ADMIN_BROWSER_COOKIE = "propel_admin_browser";
export const ADMIN_CHECK_DAYS = 30;

/**
 * Whether this admin entered an authenticator code in this browser in the
 * last 30 days. The database decides, and holds every admin rule to it.
 */
export const adminCheckPassed = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data: passed } = await supabase.rpc("admin_check_passed");
  if (passed) return true;
  const token = (await cookies()).get(ADMIN_BROWSER_COOKIE)?.value;
  if (!token) return false;
  const { data: trusted } = await supabase.rpc("use_trusted_admin_browser", { p_token: token });
  return trusted === true;
});
