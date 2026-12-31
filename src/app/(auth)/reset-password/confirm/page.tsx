import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { FormFrame } from "@/components/public/form-frame";
import { ConfirmResetForm } from "./confirm-form";

export const metadata: Metadata = { title: "Set a new password — Propel", robots: NOT_IN_SEARCH };

export default function ConfirmResetPage() {
  return (
    <FormFrame>
      <ConfirmResetForm />
    </FormFrame>
  );
}
