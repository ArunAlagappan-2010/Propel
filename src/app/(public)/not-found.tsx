import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { ActionButton, TextLink } from "@/components/public/action";

/** A missing project, portfolio or Showcase Day: still inside the public frame. */
export default function PublicNotFound() {
  return (
    <PublicShell>
      <PageHead title="Page not found" intro="Check the link, or start from the home page.">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-4">
          <ActionButton href="/">Back to Propel</ActionButton>
          <TextLink href="/projects">See all projects</TextLink>
        </div>
      </PageHead>
    </PublicShell>
  );
}
