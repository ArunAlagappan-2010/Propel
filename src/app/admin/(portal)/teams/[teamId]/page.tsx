import { redirect } from "next/navigation";

export default async function AdminTeamIndex(props: PageProps<"/admin/teams/[teamId]">) {
  const { teamId } = await props.params;
  redirect(`/admin/teams/${teamId}/milestones`);
}
