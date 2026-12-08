import type { Metadata } from "next";
import { FormFrame } from "@/components/public/form-frame";
import { MentorApplyForm } from "./mentor-apply-form";

export const metadata: Metadata = { title: "Become a mentor — Propel" };

export default function MentorApplyPage() {
  return (
    <FormFrame wide>
      <MentorApplyForm />
    </FormFrame>
  );
}
