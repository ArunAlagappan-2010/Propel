"use client";

/**
 * Shows HTML made from someone's upload. The empty sandbox means no scripts,
 * no forms and no access to this site, and its policy loads nothing from
 * other sites, so a file can't act on, or track, whoever opens it.
 */
export function SandboxedHtml({ html, title }: { html: string; title: string }) {
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width">
<style>
body{margin:0 auto;max-width:46rem;padding:2rem 1.5rem;background:#fff;color:#1b1b1f;font:16px/1.65 Georgia,"Times New Roman",serif;overflow-wrap:anywhere}
h1,h2,h3,h4{line-height:1.25;margin:1.6em 0 .5em}h1{font-size:1.7rem}h2{font-size:1.35rem}h3{font-size:1.1rem}
img{max-width:100%;height:auto}a{color:#4b32a8}
pre,code{font:13px/1.55 ui-monospace,Consolas,monospace;background:#f3f3f5}pre{padding:.9rem;overflow:auto}code{padding:.1em .3em}pre code{padding:0}
table{border-collapse:collapse;display:block;overflow:auto}td,th{border:1px solid #d4d4da;padding:.35rem .6rem;text-align:left}
blockquote{margin:1em 0;padding-left:1em;border-left:3px solid #c9c9d2;color:#4a4a55}
</style></head><body>${html}</body></html>`;
  return <iframe sandbox="" srcDoc={page} title={title} className="block h-full w-full border-0 bg-white" />;
}
