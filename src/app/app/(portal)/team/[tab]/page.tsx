import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/auth/session";
import { getMyTeamId } from "@/lib/team/data";
import { isTeamTab, TeamSpace } from "@/components/team/team-space";
import { PageHeader } from "@/components/layout/app-shell";

export const metadata: Metadata = { title: "My team — Propel" };

export default async function StudentTeamPage(props: PageProps<"/app/team/[tab]">) {
  const { tab } = await props.params;
  if (!isTeamTab(tab)) notFound();
  const viewer = await requireStudent();
  const teamId = await getMyTeamId(viewer.id);
  if (!teamId) {
    return (
      <PageHeader
        title="My team"
        description="Your team space opens here once your cohort's teams are built."
      />
    );
  }
  return (
    <TeamSpace
      teamId={teamId}
      tab={tab}
      basePath="/app/team"
      viewerId={viewer.id}
      viewerKind="student"
      search={await props.searchParams}
    />
  );
}
