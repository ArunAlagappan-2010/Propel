import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  Atkinson_Hyperlegible_Next,
  IBM_Plex_Mono,
} from "next/font/google";
import Script from "next/script";
import { PropelLaunch } from "@/components/brand/logo-loader";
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
});

export const metadata: Metadata = {
  title: "Propel — do real research, with your team",
  description:
    "Propel is a free platform where students do real research projects together in small teams, guided by mentors, finishing with a public Showcase Day and a verified portfolio.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bricolage.variable} ${atkinson.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Plays the intro only the first time this browser ever opens the site. */}
        <Script id="propel-intro" strategy="beforeInteractive">
          {`try{if(localStorage.getItem("propel-intro")){document.documentElement.setAttribute("data-intro-seen","")}else{localStorage.setItem("propel-intro","1")}}catch(e){}`}
        </Script>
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
