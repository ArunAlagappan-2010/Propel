import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { FormFrame } from "@/components/public/form-frame";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { skipLoginIfSignedIn } from "@/lib/auth/skip-login";

export const metadata: Metadata = { title: "Mentor log in — Propel", robots: NOT_IN_SEARCH };

export default async function MentorLoginPage() {
  await skipLoginIfSignedIn();
  return (
    <FormFrame>
      <LoginForm title="Mentor log in" subtitle="Welcome back to your teams." />
    </FormFrame>
  );
}
