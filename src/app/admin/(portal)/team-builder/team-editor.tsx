"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/action-form";
import { scoreTeam, sharedSlots, teamWarnings, describeSlot, type Candidate } from "@/lib/team-builder/scoring";
import { confirmTeamsAction } from "@/lib/actions/admin";

type EditorTeam = { name: string; members: string[]; mentorId: string };

/**
 * The team editor (ARCHITECTURE.md §8). Instead of drag-and-drop, every
 * student has a "Team" select, so moves work from the keyboard and with
 * screen readers (WCAG 2.1.1). Scores and warnings update live.
 */
export function TeamEditor({
  cohortId,
  candidates,
  arrangement,
  mentors,
}: {
  cohortId: string;
  candidates: Candidate[];
  arrangement: string[][];
  mentors: { id: string; name: string }[];
}) {
  const router = useRouter();
  const byId = useMemo(() => new Map(candidates.map((c) => [c.id, c])), [candidates]);
  const [teams, setTeams] = useState<EditorTeam[]>(() =>
    arrangement
      // The option may be older than the class list: drop anyone who has left.
      .map((members) => members.filter((id) => candidates.some((c) => c.id === id)))
      .filter((members) => members.length > 0)
      .map((members, i) => ({ name: `Team ${i + 1}`, members, mentorId: "" })),
  );
  // …and anyone who joined since then still needs a team.
  const placed = new Set(teams.flatMap((t) => t.members));
  const unplaced = candidates.filter((c) => !placed.has(c.id));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function move(studentId: string, to: number) {
    setTeams((prev) => {
      const next = prev.map((t) => ({ ...t, members: t.members.filter((m) => m !== studentId) }));
      if (to === next.length) next.push({ name: `Team ${to + 1}`, members: [], mentorId: "" });
      next[to].members.push(studentId);
      return next.filter((t) => t.members.length > 0);
    });
  }

  function confirm() {
    setError(null);
    start(async () => {
      const res = await confirmTeamsAction(
        JSON.stringify({
          cohortId,
          teams: teams.map((t) => ({ name: t.name, members: t.members, mentorId: t.mentorId || null })),
        }),
      );
      if (res.error) setError(res.error);
      else router.push(`/admin/team-builder?cohort=${cohortId}`);
    });
  }

  const anyWarnings = teams.some((t) => teamWarnings(t.members.map((id) => byId.get(id)!).filter(Boolean)).length);

  return (
    <div className="space-y-4">
      {unplaced.length > 0 && (
        <section className="rounded-panel border border-rule bg-sheet p-4" aria-labelledby="unplaced-h">
          <h3 id="unplaced-h" className="text-sm font-medium text-ink">No team yet</h3>
          <p className="text-pencil mb-3 text-xs">
            They joined after this option was made. Pick a team for each one, or go back and regenerate.
          </p>
          <ul className="space-y-2">
            {unplaced.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate text-ink">{m.name}</span>
                <label className="sr-only" htmlFor={`place-${m.id}`}>Team for {m.name}</label>
                <select
                  id={`place-${m.id}`}
                  value=""
                  onChange={(e) => move(m.id, Number(e.target.value))}
                  className="rounded-control border border-rule bg-paper px-2 py-1 text-xs text-graphite"
                >
                  <option value="" disabled>Pick a team</option>
                  {teams.map((x, i) => (
                    <option key={i} value={i}>{x.name}</option>
                  ))}
                  <option value={teams.length}>New team</option>
                </select>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {teams.map((t, ti) => {
          const members = t.members.map((id) => byId.get(id)!).filter(Boolean);
          const score = scoreTeam(members);
          const warnings = teamWarnings(members);
          const slot = describeSlot(sharedSlots(members)[0]);
          return (
            <section key={ti} className="rounded-panel border border-rule bg-sheet p-4" aria-label={t.name}>
              <div className="mb-3 flex items-center gap-2">
                <label htmlFor={`team-name-${ti}`} className="sr-only">Team name</label>
                <input
                  id={`team-name-${ti}`}
                  value={t.name}
                  onChange={(e) =>
                    setTeams((prev) => prev.map((x, i) => (i === ti ? { ...x, name: e.target.value } : x)))
                  }
                  className={`${inputClass} font-medium`}
                />
                <span className="font-display shrink-0 text-lg font-bold text-ink" title="Fit score">
                  {score.total}
                </span>
              </div>
              <ul className="space-y-2">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0">
                      <span className="text-ink">{m.name}</span>
                      <span className="text-pencil block truncate text-xs">
                        {[m.level, m.subjects.slice(0, 2).join(", ")].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <label className="sr-only" htmlFor={`move-${m.id}`}>Team for {m.name}</label>
                    <select
                      id={`move-${m.id}`}
                      value={ti}
                      onChange={(e) => move(m.id, Number(e.target.value))}
                      className="rounded-control border border-rule bg-paper px-2 py-1 text-xs text-graphite"
                    >
                      {teams.map((x, i) => (
                        <option key={i} value={i}>{x.name}</option>
                      ))}
                      <option value={teams.length}>New team</option>
                    </select>
                  </li>
                ))}
              </ul>
              <p className="text-pencil mt-3 text-xs">
                Interests {Math.round(score.parts.subjects * 100)}% · Shared time {Math.round(score.parts.time * 100)}% ·
                Roles {Math.round(score.parts.roles * 100)}%{slot && ` · Check-ins ${slot}`}
              </p>
              {warnings.length > 0 && (
                <ul className="mt-2 space-y-1" aria-live="polite">
                  {warnings.map((w) => (
                    <li key={w} className="text-xs text-destructive">{w}</li>
                  ))}
                </ul>
              )}
              <div className="mt-3">
                <label htmlFor={`mentor-${ti}`} className="text-pencil text-xs">Mentor</label>
                <select
                  id={`mentor-${ti}`}
                  value={t.mentorId}
                  onChange={(e) =>
                    setTeams((prev) => prev.map((x, i) => (i === ti ? { ...x, mentorId: e.target.value } : x)))
                  }
                  className={inputClass}
                >
                  <option value="">Me (interim admin mentor)</option>
                  {mentors.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
            </section>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={confirm} disabled={pending || unplaced.length > 0}>
          {pending ? "Confirming…" : "Confirm teams"}
        </Button>
        {anyWarnings && <p className="text-pencil text-xs">Some teams have warnings. You can still confirm.</p>}
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </div>
    </div>
  );
}
