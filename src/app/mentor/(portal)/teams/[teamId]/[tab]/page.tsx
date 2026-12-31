import { notFound } from "next/navigation";
import { requireMentor } from "@/lib/auth/session";
import { isTeamTab, TeamSpace } from "@/components/team/team-space";

export default async function MentorTeamPage(props: PageProps<"/mentor/teams/[teamId]/[tab]">) {
  const { teamId, tab } = await props.params;
  if (!isTeamTab(tab)) notFound();
  const viewer = await requireMentor();
  return (
    <TeamSpace
      teamId={teamId}
      tab={tab}
      basePath={`/mentor/teams/${teamId}`}
      viewerId={viewer.id}
      viewerKind={viewer.role === "admin" ? "admin" : "mentor"}
      search={await props.searchParams}
    />
  );
}
