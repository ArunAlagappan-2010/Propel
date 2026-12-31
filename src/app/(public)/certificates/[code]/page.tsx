import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { TextLink } from "@/components/public/action";
import s from "@/components/public/public.module.css";
import { Logo } from "@/components/brand/logo";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Certificate — Propel", robots: NOT_IN_SEARCH };

type Cert = { code: string; name: string; project: string | null; team: string; cohort: string; starts_on: string; weeks: number; slug: string | null };

/** Certificate + public verification (PLAN.md Phase 9). Print it to save a PDF. */
export default async function CertificatePage(props: PageProps<"/certificates/[code]">) {
  const { code } = await props.params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("verify_certificate", { p_code: code });
  const cert = data as Cert | null;

  if (!cert) {
    return (
      <PublicShell>
        <PageHead
          title="Not a valid certificate"
          intro={`No Propel certificate has the code ${code.toUpperCase()}. Check the code and try the link again.`}
        />
      </PublicShell>
    );
  }
  const end = new Date(new Date(cert.starts_on).getTime() + cert.weeks * 7 * 86_400_000);

  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-3xl px-4 pt-10 sm:px-6 sm:pt-16">
        <div className="relative rounded-panel border border-rule bg-sheet px-6 py-12 text-center sm:px-10 print:border-black print:bg-white print:text-black">
          <Logo wordmarkClassName="text-xl" />
          <p className={`${s.meta} mt-8`}>Certificate of completion</p>
          <h1 className={`${s.pageTitle} mt-3`}>{cert.name}</h1>
          <p className={`${s.body} mt-5`}>completed a team research project</p>
          <p className={`${s.itemTitle} mx-auto mt-2 max-w-xl`}>{cert.project ?? cert.team}</p>
          <p className={`${s.meta} mt-5`}>
            With {cert.team}, {cert.cohort},{" "}
            {new Date(cert.starts_on).toLocaleDateString([], { month: "long", year: "numeric" })} to{" "}
            {end.toLocaleDateString([], { month: "long", year: "numeric" })}
          </p>
          <p className="mt-10 font-mono text-xs text-pencil">Verification code {cert.code}</p>
        </div>
        <div data-contrast-scope className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 print:hidden">
          {cert.slug && (
            <p className={s.body}>
              <TextLink href={`/projects/${cert.slug}`}>View the project</TextLink>
            </p>
          )}
          <PrintButton />
        </div>
      </div>
    </PublicShell>
  );
}
