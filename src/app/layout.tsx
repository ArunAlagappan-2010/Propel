import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  Atkinson_Hyperlegible_Next,
  IBM_Plex_Mono,
  Syne,
} from "next/font/google";
import { PropelLaunch } from "@/components/brand/logo-loader";
import { DESCRIPTION, SITE_NAME } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  // The variable font, so the quiet pages can use its light weights (300–500)
  // while the hero keeps its 800.
});

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400"],
  // Only the signed-in portals use it, so public pages don't preload it.
  preload: false,
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Propel — free student research program",
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  // Proves to Google Search Console that this site is ours. Set it in Vercel.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bricolage.variable} ${atkinson.variable} ${plexMono.variable} ${syne.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <div
          aria-hidden
          className="propel-intro fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-paper px-4"
        >
          <PropelLaunch />
        </div>
        {children}
      </body>
    </html>
  );
}
