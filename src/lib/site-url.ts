/**
 * This site's own address, for links that go out in emails. Falls back to
 * the address Vercel gives the production deployment, so a missing variable
 * can never put "undefined/auth/confirm" in someone's inbox.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const set = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (set) return set.replace(/\/+$/, "");
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
