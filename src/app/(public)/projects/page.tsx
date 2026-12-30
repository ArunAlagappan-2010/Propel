import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { ActionButton } from "@/components/public/action";

export const metadata: Metadata = {
  title: "Projects — Propel",
  description: "Research projects by Propel student teams. Coming soon.",
};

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
