import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { LoginForm } from "@/app/(auth)/login/login-form";

export const metadata: Metadata = { title: "Admin log in — Propel" };

// Deliberately not linked from anywhere in the product (ARCHITECTURE.md §3).
export default function AdminLoginPage() {
  return (
    <FormFrame>
      <LoginForm title="Admin log in" subtitle="For Propel staff." />
    </FormFrame>
  );
}
