import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Propel",
    short_name: "Propel",
    description: "Real research, with your team.",
    start_url: "/app",
    display: "standalone",
    background_color: "#131315",
    theme_color: "#131315",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/propel-mark.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
