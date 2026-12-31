/** What a file is, worked out from its name: decides how it's shown and whether its words count. */
export type ViewKind =
  | "pdf"
  | "image"
  | "video"
  | "audio"
  | "markdown"
  | "notebook"
  | "table"
  | "word"
  | "sheet"
  | "slides"
  | "code"
  | "text"
  | "other";

const BY_EXT: Record<string, ViewKind> = {
  pdf: "pdf",
  png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image", avif: "image", bmp: "image", svg: "image",
  mp4: "video", webm: "video", mov: "video", m4v: "video",
  mp3: "audio", wav: "audio", m4a: "audio", ogg: "audio", flac: "audio",
  md: "markdown", markdown: "markdown",
  ipynb: "notebook",
  csv: "table", tsv: "table",
  docx: "word",
  xlsx: "sheet", xlsm: "sheet",
  pptx: "slides",
  txt: "text", log: "text", rtf: "other", tex: "code", bib: "text",
};

/** Extension → highlight.js language. */
export const CODE_LANGUAGE: Record<string, string> = {
  py: "python", js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript",
  ts: "typescript", tsx: "typescript", java: "java", kt: "kotlin", swift: "swift",
  c: "c", h: "c", cpp: "cpp", cc: "cpp", hpp: "cpp", ino: "cpp", cs: "csharp", go: "go", rs: "rust",
  rb: "ruby", php: "php", r: "r", lua: "lua", pl: "perl", sh: "bash", bash: "bash", sql: "sql",
  html: "xml", htm: "xml", xml: "xml", css: "css", scss: "scss", less: "less",
  json: "json", yaml: "yaml", yml: "yaml", toml: "ini", ini: "ini", tex: "plaintext", m: "objectivec",
  dart: "plaintext", scala: "plaintext", jl: "plaintext", ps1: "plaintext", bat: "plaintext", vue: "xml", svelte: "xml",
  gradle: "plaintext", ipynb: "json",
};

export function extensionOf(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot < 0 ? "" : base.slice(dot + 1).toLowerCase();
}

export function viewKind(name: string): ViewKind {
  const ext = extensionOf(name);
  if (BY_EXT[ext]) return BY_EXT[ext];
  if (CODE_LANGUAGE[ext]) return "code";
  return /^(dockerfile|makefile|readme|license|requirements)$/i.test(name) ? "text" : "other";
}

/**
 * Data and generated files hold text nobody typed, so they never count towards
 * a contribution. A 40,000-row CSV isn't 40,000 words of work.
 */
export function countsAsWriting(name: string): boolean {
  const kind = viewKind(name);
  if (/(^|[\\/])(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock)$|\.min\.(js|css)$/i.test(name)) {
    return false;
  }
  if (["json", "xml", "log", "svg"].includes(extensionOf(name))) return false;
  return ["pdf", "markdown", "notebook", "word", "slides", "code", "text"].includes(kind);
}
