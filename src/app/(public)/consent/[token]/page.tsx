import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { FormFrame } from "@/components/public/form-frame";
import { ConsentDecisionForm } from "./consent-decision-form";

export const metadata: Metadata = { title: "Parent approval — Propel", robots: NOT_IN_SEARCH };

export default async function ConsentTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .rpc("get_consent_request_summary", { p_token: token })
    .maybeSingle();

  return (
    <FormFrame wide>
      {!data ? (
        <p className="text-graphite text-sm">
          This link is invalid or has already been used.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-lg font-normal tracking-tight text-ink">
              {data.student_display_name} wants to join Propel
            </h1>
            <p className="text-pencil text-sm">
              Propel is a free platform where students do real research projects
              together, in small teams, guided by mentors. There are no private
              messages, no public feed, and no points or rankings — every conversation
              happens where a mentor or Propel admin can see it.
            </p>
            <p className="text-pencil text-sm">
              We collect their name, email, date of birth, and the work they do in
              Propel (projects, messages in team spaces, progress updates). Public
              pages show only a display name — never school, age, or photo.
            </p>
          </div>
          {data.status !== "pending" ? (
            <p className="text-graphite text-sm">
              This request has already been {data.status}.
            </p>
          ) : (
            <ConsentDecisionForm
              token={token}
              studentDisplayName={data.student_display_name}
            />
          )}
        </div>
      )}
    </FormFrame>
  );
}
