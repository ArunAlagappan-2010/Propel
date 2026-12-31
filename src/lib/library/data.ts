import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addCredits, creditWords, percentages, type Credits } from "./contributions";

export type MyProject = {
  id: string;
  teamId: string;
  question: string | null;
  team: string;
  cohort: string | null;
};

/** Every project the student's teams have, newest cohort first. */
export async function getMyProjects(studentId: string): Promise<MyProject[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_members")
    .select("team_id, teams!inner(name, cohorts(name, starts_on), projects(id, question))")
    .eq("student_id", studentId);
  return (data ?? [])
    .flatMap((m) => {
      const project = m.teams.projects;
      return project
        ? [
            {
              id: project.id,
              teamId: m.team_id,
              question: project.question,
              team: m.teams.name,
              cohort: m.teams.cohorts?.name ?? null,
              startsOn: m.teams.cohorts?.starts_on ?? "",
            },
          ]
        : [];
    })
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn));
}

/** What's in the project, without the stored text. */
export async function getLibrary(projectId: string) {
  const supabase = await createClient();
  const [{ data: files }, { data: papers }] = await Promise.all([
    supabase
      .from("files")
      .select(
        "id, kind, title, url, added_by, created_at, file_versions(id, author_id, storage_path, file_name, size_bytes, created_at)",
      )
      .eq("project_id", projectId)
      .order("title")
      .order("created_at", { referencedTable: "file_versions", ascending: false }),
    supabase
      .from("sources")
      .select("id, title, authors, year, url, citation_apa, storage_path, added_by, created_at")
      .eq("project_id", projectId)
      .order("title"),
  ]);
  return {
    files: (files ?? []).map(({ file_versions, ...f }) => ({ ...f, versions: file_versions })),
    papers: papers ?? [],
  };
}

export type Library = Awaited<ReturnType<typeof getLibrary>>;
export type LibraryFile = Library["files"][number];
export type Paper = Library["papers"][number];

export type Share = { id: string | null; words: number; percent: number; saves: number; papers: number };

/** Each person's share of the words in the project's code and documents. */
export async function getContributions(library: Library, memberIds: string[]) {
  const supabase = await createClient();
  const ids = library.files.map((f) => f.id);
  const { data } = ids.length
    ? await supabase
        .from("file_versions")
        .select("file_id, author_id, content_text")
        .in("file_id", ids)
        .not("content_text", "is", null)
        .order("created_at")
    : { data: [] };

  const byFile = new Map<string, { authorId: string | null; text: string }[]>();
  for (const v of data ?? []) {
    const list = byFile.get(v.file_id) ?? [];
    list.push({ authorId: v.author_id, text: v.content_text ?? "" });
    byFile.set(v.file_id, list);
  }
  const perFile = new Map<string, Share[]>();
  const total: Credits = new Map();
  for (const [id, versions] of byFile) {
    const credits = creditWords(versions);
    addCredits(total, credits);
    perFile.set(id, toShares(credits, [...credits.keys()], library, id));
  }
  const people = [...new Set<string | null>([...memberIds, ...total.keys()])];
  return { overall: toShares(total, people, library), perFile };
}

function toShares(credits: Credits, people: (string | null)[], library: Library, fileId?: string): Share[] {
  const versions = library.files.filter((f) => !fileId || f.id === fileId).flatMap((f) => f.versions);
  const words = people.map((p) => credits.get(p) ?? 0);
  const percent = percentages(words);
  return people
    .map((id, i) => ({
      id,
      words: words[i],
      percent: percent[i],
      saves: versions.filter((v) => v.author_id === id).length,
      papers: fileId ? 0 : library.papers.filter((p) => p.added_by === id).length,
    }))
    .sort((a, b) => b.words - a.words || b.saves - a.saves);
}
