import { publicPage } from "@/lib/seo";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { ActionButton } from "@/components/public/action";

export const metadata = publicPage({
  title: "Student research projects — Propel",
  description: "Research projects by Propel's high school student teams. Coming soon.",
  path: "/projects",
});

export default function ProjectsIndex() {
  return (
    <PublicShell>
      <PageHead title="Projects" intro="Coming soon. Our student teams' projects will appear here.">
        <div className="pt-3">
          <ActionButton href="/signup">Join the next cohort</ActionButton>
        </div>
      </PageHead>
    </PublicShell>
  );
}
