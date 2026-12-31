/** The longest text kept with a version. The database refuses more than 300,000 characters. */
export const MAX_TEXT = 200_000;

/** Tidies text for storing: Postgres can't hold NUL characters, and cuts mustn't split an emoji. */
export function cleanText(raw: string): string {
  const text = raw.replace(/^\uFEFF/, "").replace(/\u0000/g, "").replace(/\r\n?/g, "\n");
  return text.length <= MAX_TEXT ? text : text.slice(0, MAX_TEXT).replace(/[\uD800-\uDBFF]$/, "");
}
