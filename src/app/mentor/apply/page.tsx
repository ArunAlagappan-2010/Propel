import { publicPage } from "@/lib/seo";
import { FormFrame } from "@/components/public/form-frame";
import { MentorApplyForm } from "./mentor-apply-form";

export const metadata = publicPage({
  title: "Become a research mentor — Propel",
  description: "Volunteer a couple of hours a week to guide a team of high school students through a real research project.",
  path: "/mentor/apply",
  keywords: ["volunteer research mentor", "mentor high school students"],
});

export default function MentorApplyPage() {
  return (
    <FormFrame wide>
      <MentorApplyForm />
    </FormFrame>
  );
}
