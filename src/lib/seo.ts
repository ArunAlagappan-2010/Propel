import type { Metadata } from "next";

export const SITE_NAME = "Propel";

/**
 * What people type when they're looking for something like Propel. Google
 * ignores the keywords tag itself, so the ones that matter are also worked
 * into each page's title, description and text.
 */
export const KEYWORDS = [
  "student research program",
  "free research program for students",
  "research program for high school students",
  "online research program for high school students",
  "student-led research",
  "research mentorship for high school students",
  "student research projects",
  "research opportunities for high school students",
  "innovation tank for students",
  "design thinking workshop for schools",
  "science fair project help",
  "Propel student research",
];

export const DESCRIPTION =
  "Propel is a free, student-led research program. High school students work on real research projects in small teams, guided by mentors, and present their results.";

const IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Propel, a free student research program" };

/** Title, description, canonical address and share preview for one public page. */
export function publicPage({
  title,
  description,
  path,
  keywords = [],
}: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}): Metadata {
  return {
    title,
    description,
    keywords: [...keywords, ...KEYWORDS],
    alternates: { canonical: path },
    // Setting openGraph here replaces the inherited one, picture included.
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en", title, description, url: path, images: [IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [IMAGE.url] },
  };
}

/** For pages with nothing for a searcher, or with a student's personal details. */
export const NOT_IN_SEARCH: Metadata["robots"] = { index: false, follow: false };
