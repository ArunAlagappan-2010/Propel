/** The parts of a Jupyter notebook the viewer shows. */
export type Cell = { type: "code" | "markdown"; source: string; outputs: string[]; images: string[] };

const joined = (v: unknown): string =>
  Array.isArray(v) ? v.map(String).join("") : typeof v === "string" ? v : "";

export function readNotebook(json: string): { language: string; cells: Cell[] } {
  const nb = JSON.parse(json);
  const cells: Cell[] = (Array.isArray(nb.cells) ? nb.cells : []).map((c: Record<string, unknown>) => {
    const outputs: string[] = [];
    const images: string[] = [];
    for (const o of (Array.isArray(c.outputs) ? c.outputs : []) as Record<string, unknown>[]) {
      const data = (o.data ?? {}) as Record<string, unknown>;
      const png = joined(data["image/png"]).replace(/\s/g, "");
      if (/^[A-Za-z0-9+/=]+$/.test(png)) images.push(`data:image/png;base64,${png}`);
      else if (o.output_type === "error") outputs.push(`${joined(o.ename)}: ${joined(o.evalue)}`);
      else {
        const text = joined(o.text) || joined(data["text/plain"]);
        if (text) outputs.push(text);
      }
    }
    return { type: c.cell_type === "code" ? "code" : "markdown", source: joined(c.source), outputs, images };
  });
  return { language: String(nb.metadata?.language_info?.name ?? "python"), cells };
}
