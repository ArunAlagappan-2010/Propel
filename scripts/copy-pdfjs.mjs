// The PDF viewer's worker, fonts and decoders have to be plain files the
// browser can fetch, so they're copied from the package into public/pdfjs
// (ignored by git) before every dev start and build.
import { cpSync, mkdirSync, rmSync } from "node:fs";

const from = "node_modules/pdfjs-dist";
const to = "public/pdfjs";
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cpSync(`${from}/legacy/build/pdf.worker.min.mjs`, `${to}/pdf.worker.min.mjs`);
for (const dir of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  cpSync(`${from}/${dir}`, `${to}/${dir}`, { recursive: true });
}
