"use client";

/**
 * Excel and PowerPoint files are zips of XML. This reads the part a viewer
 * needs: cell values, and the words on each slide.
 */
export type Sheet = { name: string; rows: string[][] };

const MAX_ROWS = 1000;
const MAX_COLUMNS = 60;

async function unzip(data: ArrayBuffer) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(data);
  const xml = async (path: string) => {
    const text = await zip.file(path)?.async("string");
    return text ? new DOMParser().parseFromString(text, "application/xml") : null;
  };
  return { zip, xml };
}

const all = (node: Document | Element, tag: string) =>
  Array.from(node.getElementsByTagNameNS("*", tag));
const textOf = (node: Element, tag: string) => all(node, tag).map((t) => t.textContent ?? "").join("");

/** "BC12" → 54 (zero-based column). */
function columnIndex(ref: string): number {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, "")) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

/** Part names from a .rels file, by relationship id. */
async function relations(xml: (p: string) => Promise<Document | null>, path: string, base: string) {
  const doc = await xml(path);
  return new Map(
    (doc ? all(doc, "Relationship") : []).map((r) => {
      const target = r.getAttribute("Target") ?? "";
      return [r.getAttribute("Id") ?? "", target.startsWith("/") ? target.slice(1) : `${base}${target}`];
    }),
  );
}

const relId = (e: Element) =>
  e.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ??
  e.getAttribute("r:id") ??
  "";

export async function readSheets(data: ArrayBuffer): Promise<Sheet[]> {
  const { xml } = await unzip(data);
  const workbook = await xml("xl/workbook.xml");
  if (!workbook) throw new Error("Not an Excel file");
  const parts = await relations(xml, "xl/_rels/workbook.xml.rels", "xl/");
  const strings = await xml("xl/sharedStrings.xml");
  const shared = strings ? all(strings, "si").map((si) => textOf(si, "t")) : [];

  const sheets: Sheet[] = [];
  for (const s of all(workbook, "sheet")) {
    const doc = await xml(parts.get(relId(s)) ?? "");
    if (!doc) continue;
    const rows: string[][] = [];
    for (const r of all(doc, "row").slice(0, MAX_ROWS)) {
      const at = Number(r.getAttribute("r") ?? rows.length + 1) - 1;
      if (at >= MAX_ROWS) break;
      while (rows.length < at) rows.push([]);
      const row: string[] = [];
      for (const c of all(r, "c")) {
        const col = c.hasAttribute("r") ? columnIndex(c.getAttribute("r")!) : row.length;
        if (col >= MAX_COLUMNS) break;
        while (row.length < col) row.push("");
        const type = c.getAttribute("t");
        const value = textOf(c, "v");
        row[col] =
          type === "s" ? (shared[Number(value)] ?? "")
          : type === "inlineStr" ? textOf(c, "t")
          : type === "b" ? (value === "1" ? "TRUE" : "FALSE")
          : value;
      }
      rows.push(row);
    }
    sheets.push({ name: s.getAttribute("name") ?? `Sheet ${sheets.length + 1}`, rows });
  }
  return sheets;
}

/** The text on each slide, one paragraph per line, in presentation order. */
export async function readSlides(data: ArrayBuffer): Promise<string[]> {
  const { xml } = await unzip(data);
  const deck = await xml("ppt/presentation.xml");
  if (!deck) throw new Error("Not a PowerPoint file");
  const parts = await relations(xml, "ppt/_rels/presentation.xml.rels", "ppt/");
  const slides: string[] = [];
  for (const s of all(deck, "sldId")) {
    const doc = await xml(parts.get(relId(s)) ?? "");
    slides.push(
      doc
        ? all(doc, "p")
            .map((p) => textOf(p, "t"))
            .filter((t) => t.trim())
            .join("\n")
        : "",
    );
  }
  return slides;
}
