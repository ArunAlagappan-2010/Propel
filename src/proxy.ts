import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { isStrayAuthLink } from "@/lib/auth/confirm-link";

/** ARCHITECTURE.md §4 — route guard. Centralises the "logged in? right role?"
 * checks; each app's pages still re-check (defense in depth, and the real
 * enforcement is always Postgres RLS), but this is what stops a wrong-role
 * request before it renders anything.
 */
const PUBLIC_PREFIXES = [
  "/",
  "/innovation-tank",
  "/about",
  "/projects",
  "/u",
  "/showcase",
  "/signup",
  "/login",
  "/reset-password",
  "/auth/confirm",
  "/consent",
  "/mentor/apply",
  "/mentor/login",
  "/mentor/status",
  "/admin/login",
  "/certificates",
  "/api/certificates",
  "/api/cron",
  "/manifest.webmanifest",
  "/robots.txt",
  "/sitemap.xml",
  "/opengraph-image",
];

function isPublic(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some(
    (p) => p !== "/" && (pathname === p || pathname.startsWith(p + "/")),
  );
}

function loginFor(pathname: string): string {
  if (pathname.startsWith("/admin")) return "/admin/login";
  if (pathname.startsWith("/mentor")) return "/mentor/login";
  return "/login";
}

function homeFor(role: "student" | "mentor" | "admin"): string {
  if (role === "admin") return "/admin";
  if (role === "mentor") return "/mentor";
  return "/app";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // No Supabase project linked yet (.env.local unset) — pass requests
  // through untouched instead of throwing on every route.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.next();
  }

  if (isStrayAuthLink(pathname, request.nextUrl.searchParams)) {
    const confirm = request.nextUrl.clone();
    confirm.pathname = "/auth/confirm";
    return NextResponse.redirect(confirm);
  }

  const { supabaseResponse, user, supabase } = await updateSession(request);

  // Renewing a session replaces its token, and the old one stops working. Every
  // answer has to carry the new cookies, redirects too, or the visitor is
  // logged out on their next page.
  const keepSession = (response: NextResponse) => {
    for (const cookie of supabaseResponse.cookies.getAll()) response.cookies.set(cookie);
    return response;
  };
  const goTo = (path: string) => keepSession(NextResponse.redirect(new URL(path, request.url)));

  if (isPublic(pathname)) {
    return supabaseResponse;
  }

  if (!user) {
    return goTo(loginFor(pathname));
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return goTo(loginFor(pathname));
  }

  const inAdmin = pathname.startsWith("/admin");
  const inMentor = pathname.startsWith("/mentor");
  const inApp = pathname.startsWith("/app");

  if (inAdmin && profile.role !== "admin") {
    return keepSession(new NextResponse("Not found", { status: 404 }));
  }
  if (inMentor && profile.role !== "mentor" && profile.role !== "admin") {
    return goTo(homeFor(profile.role));
  }
  if (inApp && profile.role !== "student") {
    return goTo(homeFor(profile.role));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|pdfjs/|google[0-9a-f]+\\.html$|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
