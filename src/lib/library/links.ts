/** Google Docs, Sheets and Slides links: how to preview one, and where its plain text is. */
export type GoogleFile = { app: "document" | "spreadsheets" | "presentation"; id: string };

export function parseGoogleFile(link: string): GoogleFile | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "docs.google.com") return null;
  // "/document/d/e/<id>" is a link to a published copy: it has no export.
  const m = url.pathname.match(
    /^\/(document|spreadsheets|presentation)\/(?:u\/\d+\/)?d\/([\w-]{20,})(?:\/|$)/,
  );
  return m ? { app: m[1] as GoogleFile["app"], id: m[2] } : null;
}

export const googlePreviewUrl = (f: GoogleFile) =>
  `https://docs.google.com/${f.app}/d/${f.id}/preview`;

/** Null for spreadsheets: numbers in cells aren't counted as writing. */
export function googleTextUrl(f: GoogleFile): string | null {
  if (f.app === "document") return `https://docs.google.com/document/d/${f.id}/export?format=txt`;
  if (f.app === "presentation") return `https://docs.google.com/presentation/d/${f.id}/export/txt`;
  return null;
}

/** Hosts an export may redirect to. Anything else (a login page, say) is refused. */
export function isGoogleExportHost(url: URL): boolean {
  return (
    url.protocol === "https:" &&
    (url.hostname === "docs.google.com" || url.hostname.endsWith(".googleusercontent.com"))
  );
}
