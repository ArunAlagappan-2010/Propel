import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";

export const metadata: Metadata = { title: "Learn — Propel" };

const LEVEL: Record<string, string> = { middle: "Middle school", high: "High school", college: "College" };

export default async function LearnPage(props: PageProps<"/app/learn">) {
  const { subject } = await props.searchParams;
  const active = typeof subject === "string" ? subject : "";
  const supabase = await createClient();
  const [{ data: lessons }, { data: ideas }] = await Promise.all([
    supabase
      .from("lessons")
      .select("id, title, skill, milestone_position, mux_playback_id")
      .eq("status", "published")
      .order("milestone_position", { nullsFirst: false }),
    supabase.from("ideas").select("id, question, subject, level").order("subject"),
  ]);
  const subjects = [...new Set((ideas ?? []).map((i) => i.subject).filter(Boolean))] as string[];
  const shown = active ? (ideas ?? []).filter((i) => i.subject === active) : (ideas ?? []);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Learn"
      />

      <section aria-labelledby="lessons">
        <h2 id="lessons" className="font-display mb-3 text-base font-bold text-ink">Skill lessons</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(lessons ?? []).map((l) => (
            <article key={l.id} className="overflow-hidden rounded-panel border border-rule bg-sheet">
              {l.mux_playback_id ? (
                <iframe
                  src={`https://player.mux.com/${l.mux_playback_id}`}
                  title={l.title}
                  className="aspect-video w-full"
                  allow="encrypted-media; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                />
              ) : (
                <div className="flex aspect-video items-center justify-center bg-smudge text-xs text-pencil">
                  Video coming soon
                </div>
              )}
              <div className="p-4">
                <h3 className="text-sm font-medium text-ink">{l.title}</h3>
                <p className="text-pencil text-xs">
                  {l.skill}
                  {l.milestone_position && ` · for milestone ${l.milestone_position}`}
                </p>
              </div>
            </article>
          ))}
        </div>
        {!lessons?.length && <EmptyState>Lessons are on their way.</EmptyState>}
      </section>

      <Panel title="Idea bank">
        {subjects.length > 0 && (
          <nav aria-label="Filter by subject" className="mb-4 flex flex-wrap gap-2">
            {["", ...subjects].map((s) => (
              <a
                key={s || "all"}
                href={s ? `?subject=${encodeURIComponent(s)}` : "?"}
                aria-current={s === active ? "page" : undefined}
                className={`rounded-full border px-3 py-1 text-xs ${s === active ? "border-highlighter text-ink" : "border-rule text-pencil hover:text-graphite"}`}
              >
                {s || "All"}
              </a>
            ))}
          </nav>
        )}
        <ul className="divide-y divide-rule">
          {shown.map((i) => (
            <li key={i.id} className="py-3">
              <p className="text-sm text-ink">{i.question}</p>
              <p className="text-pencil text-xs">
                {[i.subject, i.level ? LEVEL[i.level] : null].filter(Boolean).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
        {!shown.length && <EmptyState>No ideas here yet.</EmptyState>}
      </Panel>
    </div>
  );
}
