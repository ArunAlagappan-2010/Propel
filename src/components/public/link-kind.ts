/** How an action link renders: a Next link, a plain anchor out of the site, or a button. */
export function linkKind(href?: string): "internal" | "external" | "button" {
  if (!href) return "button";
  if (href.startsWith("/") || href.startsWith("#")) return "internal";
  return "external";
}
