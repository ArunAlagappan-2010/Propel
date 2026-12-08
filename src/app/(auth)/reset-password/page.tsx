import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Reset password — Propel" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { expired } = await searchParams;
  return (
    <FormFrame>
      {expired ? (
        <p role="alert" className="mb-5 border-l border-rule pl-3 text-sm text-pencil">
          That reset link has expired or was already used. Enter your email to get a new one, and open it in
          this same browser.
        </p>
      ) : null}
      <ResetPasswordForm />
    </FormFrame>
  );
}
