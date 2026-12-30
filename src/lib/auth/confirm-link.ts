/** The parameters Supabase can put on the link back to the site. */
const LINK_PARAMS = ["code", "token_hash", "error_code"];

/**
 * When the address we asked Supabase to return to isn't on its allow list,
 * it sends people to the home page instead, with the one-time code still on
 * the URL. This spots that, so the proxy can hand the code to /auth/confirm
 * rather than quietly dropping it.
 */
export function isStrayAuthLink(pathname: string, params: URLSearchParams): boolean {
  return pathname === "/" && LINK_PARAMS.some((p) => params.has(p));
}

/** Only same-site paths: an email link must never bounce anyone elsewhere. */
export function safeNext(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/")) return null;
  const base = "http://propel.invalid";
  try {
    const url = new URL(raw, base);
    if (url.origin !== base || url.pathname.startsWith("//")) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}
