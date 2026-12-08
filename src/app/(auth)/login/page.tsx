import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in — Propel" };

export default function LoginPage() {
  return (
    <FormFrame>
      <LoginForm />
    </FormFrame>
  );
}
