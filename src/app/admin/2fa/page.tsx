import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/brand/logo";
import { AdminMfaForm } from "./admin-mfa-form";

export const metadata: Metadata = { title: "Two-factor login — Propel admin", robots: NOT_IN_SEARCH };

export default async function Admin2faPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") redirect("/");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.currentLevel === "aal2") redirect("/admin");

  return (
    <div className="flex min-h-screen flex-col items-center bg-paper px-6 py-16">
      <Link href="/" className="mb-10">
        <Logo />
      </Link>
      <div className="w-full max-w-sm rounded-panel border border-rule bg-sheet p-6 sm:p-8">
        <AdminMfaForm />
      </div>
    </div>
  );
}
