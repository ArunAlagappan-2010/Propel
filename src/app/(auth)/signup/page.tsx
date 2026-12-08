import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Join Propel" };

export default function SignupPage() {
  return (
    <FormFrame>
      <SignupForm />
    </FormFrame>
  );
}
