import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Reset password — Propel" };

export default function ResetPasswordPage() {
  return (
    <FormFrame>
      <ResetPasswordForm />
    </FormFrame>
  );
}
