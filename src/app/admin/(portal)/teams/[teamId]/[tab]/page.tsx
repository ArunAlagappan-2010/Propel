import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { isTeamTab, TeamSpace } from "@/components/team/team-space";

export default async function AdminTeamPage(props: PageProps<"/admin/teams/[teamId]/[tab]">) {
  const { teamId, tab } = await props.params;
  if (!isTeamTab(tab)) notFound();
  const viewer = await requireAdmin();
  return (
    <TeamSpace
      teamId={teamId}
      tab={tab}
      basePath={`/admin/teams/${teamId}`}
      viewerId={viewer.id}
      viewerKind="admin"
      search={await props.searchParams}
    />
  );
}
