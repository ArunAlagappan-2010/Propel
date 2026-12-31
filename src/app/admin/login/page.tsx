import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { FormFrame } from "@/components/public/form-frame";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { skipLoginIfSignedIn } from "@/lib/auth/skip-login";

export const metadata: Metadata = { title: "Admin log in — Propel", robots: NOT_IN_SEARCH };

// Deliberately not linked from anywhere in the product (ARCHITECTURE.md §3).
export default async function AdminLoginPage() {
  await skipLoginIfSignedIn();
  return (
    <FormFrame>
      <LoginForm title="Admin log in" subtitle="For Propel staff." />
    </FormFrame>
  );
}
