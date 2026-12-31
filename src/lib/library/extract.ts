"use client";

import { countsAsWriting, viewKind } from "./kinds";
import { cleanText, MAX_TEXT } from "./text";

/**
 * The words in a file, read in the browser as it's uploaded, so versions can
 * be compared later. Null when there are none to count, or the file can't be
 * read; it's still uploaded either way.
 */
export async function extractText(file: File): Promise<string | null> {
  if (!countsAsWriting(file.name)) return null;
  try {
    const text = await read(file);
    return text === null || !text.trim() ? null : cleanText(text);
  } catch (e) {
    console.warn("[extract-text]", file.name, e);
    return null;
  }
}

async function read(file: File): Promise<string | null> {
  switch (viewKind(file.name)) {
    case "pdf": {
      const { openPdf } = await import("./pdf");
      const pdf = await openPdf(await file.arrayBuffer());
      let text = "";
      for (let n = 1; n <= pdf.numPages && text.length < MAX_TEXT; n++) {
        const { items } = await (await pdf.getPage(n)).getTextContent();
        for (const i of items) if ("str" in i) text += i.str + (i.hasEOL ? "\n" : "");
        text += "\n";
      }
      await pdf.loadingTask.destroy();
      return text;
    }
    case "word": {
      const { default: mammoth } = await import("mammoth");
      return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
    }
    case "slides": {
      const { readSlides } = await import("./office");
      return (await readSlides(await file.arrayBuffer())).join("\n");
    }
    case "notebook": {
      const { readNotebook } = await import("./notebook");
      return readNotebook(await file.text()).cells.map((c) => c.source).join("\n");
    }
    default: {
      const text = await file.text();
      // A binary file with a text file's name.
      return text.slice(0, 5000).includes("\u0000") ? null : text;
    }
  }
}
