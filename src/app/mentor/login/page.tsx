import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { LoginForm } from "@/app/(auth)/login/login-form";

export const metadata: Metadata = { title: "Mentor log in — Propel" };

export default function MentorLoginPage() {
  return (
    <FormFrame>
      <LoginForm title="Mentor log in" subtitle="Welcome back to your teams." />
    </FormFrame>
  );
}
