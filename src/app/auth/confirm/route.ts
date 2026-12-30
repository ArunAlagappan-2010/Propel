import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth/confirm-link";
import { resolvePostLoginDestination } from "@/lib/auth/post-login";

/**
 * Landing point for Supabase email links (password reset, email confirm).
 * Turns the one-time code in the link into a signed-in session, then sends
 * the user on to `next`, or to wherever their account belongs. Handles both
 * link styles Supabase can send:
 *   ?token_hash=...&type=...  works in any browser (needs the email template
 *                             described in README.md)
 *   ?code=...                 works only in the browser that signed up
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = type === "recovery" ? "/reset-password/confirm" : safeNext(url.searchParams.get("next"));
  const go = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  if (ok) return go(next ?? (await resolvePostLoginDestination()));
  if (next?.startsWith("/reset-password")) return go("/reset-password?expired=1");
  // A ?code= link means Supabase has already confirmed the address and only
  // the automatic log-in failed, which is normal in a different browser.
  return go(code ? "/login?confirmed=1" : "/login?link=expired");
}
