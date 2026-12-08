import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { ConfirmResetForm } from "./confirm-form";

export const metadata: Metadata = { title: "Set a new password — Propel" };

export default function ConfirmResetPage() {
  return (
    <FormFrame>
      <ConfirmResetForm />
    </FormFrame>
  );
}
