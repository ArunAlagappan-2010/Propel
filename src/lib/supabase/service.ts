import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

/** Bypasses every row rule. Only for scheduled jobs, never for a user's request. */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
