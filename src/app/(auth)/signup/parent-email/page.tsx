import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolvePostLoginDestination } from "@/lib/auth/post-login";
import { FormFrame } from "@/components/public/form-frame";
import { ParentEmailForm } from "./parent-email-form";

export const metadata: Metadata = { title: "Parent approval needed — Propel" };

export default async function ParentEmailPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Only under-18 students still waiting on consent belong here (they may come
  // back to fix a mistyped parent email). Anyone already approved, or 18+,
  // goes where they actually belong.
  const destination = await resolvePostLoginDestination();
  if (destination !== "/signup/parent-email" && destination !== "/consent-pending") {
    redirect(destination);
  }

  return (
    <FormFrame>
      <ParentEmailForm />
    </FormFrame>
  );
}
