import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import { PageHeader, EmptyState } from "@/components/layout/app-shell";
import { requestNow } from "@/lib/time";

export const metadata: Metadata = { title: "Students — Propel admin" };

const LEVEL: Record<string, string> = { middle: "Middle", high: "High", college: "College" };

export default async function StudentsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: profiles }, { data: sps }, { data: consents }, { data: enrolments }] = await Promise.all([
    supabase.from("profiles").select("id, display_name, date_of_birth, status, created_at").eq("role", "student").order("created_at", { ascending: false }),
    supabase.from("student_profiles").select("user_id, school_level, subjects, onboarding_done"),
    supabase.from("parental_consents").select("student_id, status"),
    supabase.from("enrolments").select("student_id, cohorts(name)"),
  ]);
  const now = requestNow();

  return (
    <div>
      <PageHeader title="Students" />
      <div className="overflow-x-auto rounded-panel border border-rule bg-sheet">
        <table className="w-full text-left text-sm">
          <thead className="text-pencil border-b border-rule text-xs">
            <tr>
              <th scope="col" className="px-4 py-2 font-normal">Name</th>
              <th scope="col" className="px-4 py-2 font-normal">Age</th>
              <th scope="col" className="px-4 py-2 font-normal">Level</th>
              <th scope="col" className="px-4 py-2 font-normal">Status</th>
              <th scope="col" className="px-4 py-2 font-normal">Consent</th>
              <th scope="col" className="px-4 py-2 font-normal">Cohort</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {(profiles ?? []).map((p) => {
              const sp = (sps ?? []).find((s) => s.user_id === p.id);
              const consent = (consents ?? []).find((c) => c.student_id === p.id);
              const cohort = (enrolments ?? []).find((e) => e.student_id === p.id)?.cohorts?.name;
              const age = p.date_of_birth ? Math.floor((now - new Date(p.date_of_birth).getTime()) / (365.25 * 86_400_000)) : null;
              return (
                <tr key={p.id}>
                  <td className="px-4 py-2 text-ink">{p.display_name}</td>
                  <td className="px-4 py-2 text-graphite">{age ?? "—"}</td>
                  <td className="px-4 py-2 text-graphite">{sp?.school_level ? LEVEL[sp.school_level] : "—"}</td>
                  <td className="px-4 py-2 text-graphite">
                    {p.status.replace("_", " ")}
                    {sp && !sp.onboarding_done && " · onboarding"}
                  </td>
                  <td className="px-4 py-2 text-graphite">{consent?.status ?? (age !== null && age >= 18 ? "not needed" : "—")}</td>
                  <td className="px-4 py-2 text-graphite">{cohort ?? "Waitlist"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!profiles?.length && <div className="p-4"><EmptyState>No students yet.</EmptyState></div>}
      </div>
    </div>
  );
}
