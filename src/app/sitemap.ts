import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { siteUrl } from "@/lib/site-url";
import type { Database } from "@/lib/supabase/types";

export const revalidate = 3600;

const PAGES = ["", "/innovation-tank", "/about", "/projects", "/showcase", "/signup", "/mentor/apply"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  return [...PAGES, ...(await publishedProjects())].map((path) => ({ url: `${base}${path}` }));
}

/** Pages teams chose to publish. The sitemap still works if they can't be read. */
async function publishedProjects(): Promise<string[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];
  try {
    const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
    const { data } = await supabase.rpc("list_public_projects");
    return (data ?? []).map((p) => `/projects/${p.slug}`);
  } catch {
    return [];
  }
}
