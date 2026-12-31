import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth/session";
import { getMyProjects } from "@/lib/library/data";
import { PageHeader } from "@/components/layout/app-shell";

export const metadata: Metadata = { title: "My projects — Propel" };

export default async function MyProjectsPage() {
  const viewer = await requireStudent();
  const [latest] = await getMyProjects(viewer.id);
  if (latest) redirect(`/app/projects/${latest.id}`);
  return (
    <PageHeader
      title="My projects"
      description="Your project opens here once your cohort's teams are built. You'll keep its papers, code and documents in one place."
    />
  );
}
