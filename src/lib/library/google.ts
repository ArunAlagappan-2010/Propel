import "server-only";
import { googleTextUrl, isGoogleExportHost, type GoogleFile } from "./links";
import { cleanText } from "./text";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * The plain text of a Google Doc or Slides file that anyone with the link can
 * open. Null when Google wants a log-in first, or doesn't answer. Only ever
 * talks to Google: the address is built from the file's id, and every
 * redirect is checked.
 */
export async function fetchGoogleText(file: GoogleFile): Promise<string | null> {
  const start = googleTextUrl(file);
  if (!start) return null;
  try {
    let url = new URL(start);
    const signal = AbortSignal.timeout(12_000);
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(url, { redirect: "manual", signal, cache: "no-store" });
      const next = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && next) {
        url = new URL(next, url);
        if (!isGoogleExportHost(url)) return null;
        continue;
      }
      if (!res.ok || !res.body || !res.headers.get("content-type")?.startsWith("text/plain")) return null;
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
        chunks.push(chunk);
        if ((size += chunk.length) > MAX_BYTES) break;
      }
      return cleanText(Buffer.concat(chunks).toString("utf8"));
    }
  } catch (e) {
    console.error("[google-text]", e instanceof Error ? e.message : e);
  }
  return null;
}
