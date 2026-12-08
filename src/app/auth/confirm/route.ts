import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing point for Supabase email links (password reset, email confirm).
 * Turns the one-time code in the link into a signed-in session, then sends
 * the user on to `next`. Handles both link styles Supabase can send:
 *   ?code=...                 (PKCE, the @supabase/ssr default)
 *   ?token_hash=...&type=...  (custom email templates)
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  // Only same-site paths — never let the link bounce users to another site.
  const rawNext = url.searchParams.get("next") ?? "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\") ? rawNext : "/";

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  if (!ok) {
    const fail = next.startsWith("/reset-password") ? "/reset-password?expired=1" : "/login";
    return NextResponse.redirect(new URL(fail, url.origin));
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
