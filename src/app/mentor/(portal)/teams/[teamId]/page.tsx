import { redirect } from "next/navigation";

export default async function MentorTeamIndex(props: PageProps<"/mentor/teams/[teamId]">) {
  const { teamId } = await props.params;
  redirect(`/mentor/teams/${teamId}/milestones`);
}
