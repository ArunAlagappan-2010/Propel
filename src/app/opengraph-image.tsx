import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Propel, a free student research program";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture shown when a link to Propel is shared. */
export default async function Image() {
  const mark = await readFile(join(process.cwd(), "public/brand/propel-mark.png"), "base64");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#131315",
          color: "#f4f3f7",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/png;base64,${mark}`} alt="" height={120} />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 132, letterSpacing: -4 }}>Propel</div>
          <div style={{ fontSize: 42, color: "#b9a5ff" }}>The free, student-led research program</div>
        </div>
      </div>
    ),
    size,
  );
}
