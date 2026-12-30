import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  getTeamContext,
  MILESTONE_LABEL,
  ROLE_LABEL,
  type TeamContext,
} from "@/lib/team/data";
import {
  addSourceAction,
  addTaskAction,
  completeProjectAction,
  decideMilestoneAction,
  deleteFileAction,
  deleteSourceAction,
  deleteTaskAction,
  moveTaskAction,
  postProgressAction,
  scheduleCheckInAction,
  submitMilestoneAction,
  updateProjectAction,
  uploadFileAction,
} from "@/lib/actions/team";
import { ActionForm, Field, inputClass } from "@/components/forms/action-form";
import { UploadForm } from "@/components/forms/upload-form";
import { LocalTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import { Panel, EmptyState } from "@/components/layout/app-shell";
import { TeamChat } from "./chat";
import { NotesEditor } from "./notes-editor";
import { Trail } from "./trail";
import { TzOffsetInput } from "./tz-offset-input";
import { cn } from "@/lib/utils";
import { requestNow } from "@/lib/time";

export const TEAM_TABS = [
  { slug: "chat", label: "Chat" },
  { slug: "board", label: "Board" },
  { slug: "milestones", label: "Milestones" },
  { slug: "notes", label: "Notes" },
  { slug: "sources", label: "Sources" },
  { slug: "files", label: "Files" },
  { slug: "check-ins", label: "Check-ins" },
] as const;
export type TeamTab = (typeof TEAM_TABS)[number]["slug"];

export function isTeamTab(v: string | undefined): v is TeamTab {
  return TEAM_TABS.some((t) => t.slug === v);
}

type ViewerKind = "student" | "mentor" | "admin";

/**
 * One team space, three doors: /app/team (student), /mentor/teams/[id] and
 * /admin/teams/[id]. Same tabs for everyone; only the controls differ by role
 * (students submit milestones and post updates, mentors and admins review).
 */
export async function TeamSpace({
  teamId,
  tab,
  basePath,
  viewerId,
  viewerKind,
}: {
  teamId: string;
  tab: TeamTab;
  basePath: string;
  viewerId: string;
  viewerKind: ViewerKind;
}) {
  const ctx = await getTeamContext(teamId);
  if (!ctx) notFound();
  const path = `${basePath}/${tab}`;

  return (
    <div className="space-y-6">
      <TeamHeader ctx={ctx} />
      <nav aria-label="Team space" className="overflow-x-auto border-b border-rule [scrollbar-width:none]">
        <ul className="flex gap-1">
          {TEAM_TABS.map((t) => (
            <li key={t.slug}>
              <Link
                href={`${basePath}/${t.slug}`}
                aria-current={t.slug === tab ? "page" : undefined}
                className={cn(
                  "-mb-px block border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                  t.slug === tab
                    ? "border-highlighter font-medium text-ink"
                    : "border-transparent text-pencil hover:text-graphite",
                )}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "chat" && <ChatTab ctx={ctx} viewerId={viewerId} />}
      {tab === "board" && <BoardTab ctx={ctx} path={path} />}
      {tab === "milestones" && <MilestonesTab ctx={ctx} path={path} viewerKind={viewerKind} />}
      {tab === "notes" && <NotesTab ctx={ctx} />}
      {tab === "sources" && <SourcesTab ctx={ctx} path={path} />}
      {tab === "files" && <FilesTab ctx={ctx} path={path} />}
      {tab === "check-ins" && (
        <CheckInsTab ctx={ctx} path={path} viewerId={viewerId} viewerKind={viewerKind} />
      )}
    </div>
  );
}

function TeamHeader({ ctx }: { ctx: TeamContext }) {
  const mentorLine = ctx.mentors.length
    ? ctx.mentors.map((m) => (m.interim ? `${m.name} (Propel admin)` : m.name)).join(", ")
    : "Propel admin";
  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-ink">{ctx.team.name}</h1>
      {ctx.project?.question && (
        <p className="mt-1 max-w-2xl text-sm text-graphite">{ctx.project.question}</p>
      )}
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-pencil">
        {ctx.members.map((m) => (
          <li key={m.id}>
            <span className="text-graphite">{m.name}</span> · {ROLE_LABEL[m.role]}
          </li>
        ))}
        <li>
          Mentor: <span className="text-graphite">{mentorLine}</span>
        </li>
        {ctx.team.checkin_day_time && <li>Check-ins: {ctx.team.checkin_day_time}</li>}
        {ctx.team.cohorts?.name && <li>{ctx.team.cohorts.name}</li>}
      </ul>
    </div>
  );
}

async function ChatTab({ ctx, viewerId }: { ctx: TeamContext; viewerId: string }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chat_messages")
    .select("id, author_id, body, created_at")
    .eq("team_id", ctx.team.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const names: Record<string, string> = {};
  for (const [id, v] of ctx.names) names[id] = v.name;
  return (
    <TeamChat
      teamId={ctx.team.id}
      viewerId={viewerId}
      initial={(data ?? []).reverse()}
      names={names}
    />
  );
}

async function getMilestones(projectId: string | undefined) {
  if (!projectId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("milestones")
    .select("id, title, status, position, due_on")
    .eq("project_id", projectId)
    .order("position");
  return data ?? [];
}

const COLUMNS = [
  { key: "todo", label: "To do" },
  { key: "doing", label: "Doing" },
  { key: "done", label: "Done" },
] as const;

async function BoardTab({ ctx, path }: { ctx: TeamContext; path: string }) {
  const milestones = await getMilestones(ctx.project?.id);
  if (!milestones.length) return <EmptyState>The board opens once your project is set up.</EmptyState>;
  const supabase = await createClient();
  const { data: tasks } = await supabase
    .from("tasks")
    .select("id, title, column, owner_id, due_on, milestone_id")
    .in(
      "milestone_id",
      milestones.map((m) => m.id),
    )
    .order("due_on", { ascending: true, nullsFirst: false });
  const current = milestones.find((m) => m.status !== "approved" && m.status !== "locked");
  const milestoneTitle = new Map(milestones.map((m) => [m.id, m.title]));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = (tasks ?? []).filter((t) => t.column === col.key);
          return (
            <section key={col.key} className="rounded-panel border border-rule bg-sheet p-3">
              <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-medium text-graphite">
                {col.label} <span className="text-pencil text-xs">{list.length}</span>
              </h2>
              <ul className="space-y-2">
                {list.map((t) => (
                  <li key={t.id} className="rounded-control border border-rule bg-paper p-3">
                    <p className="text-sm text-ink">{t.title}</p>
                    <p className="text-pencil mt-1 text-xs">
                      {milestoneTitle.get(t.milestone_id)}
                      {t.owner_id && ` · ${ctx.names.get(t.owner_id)?.name ?? "Teammate"}`}
                      {t.due_on && ` · due ${new Date(t.due_on).toLocaleDateString()}`}
                    </p>
                    {/* Buttons, not drag-and-drop: every move works from the keyboard. */}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {COLUMNS.filter((c) => c.key !== col.key).map((c) => (
                        <form key={c.key} action={moveTaskAction.bind(null, path, t.id, c.key)}>
                          <Button type="submit" size="xs" variant="outline">
                            Move to {c.label.toLowerCase()}
                          </Button>
                        </form>
                      ))}
                      <form action={deleteTaskAction.bind(null, path, t.id)}>
                        <Button type="submit" size="icon-xs" variant="ghost" aria-label={`Delete ${t.title}`}>
                          <Trash2 aria-hidden />
                        </Button>
                      </form>
                    </div>
                  </li>
                ))}
                {!list.length && <li className="text-pencil px-1 text-xs">Nothing here.</li>}
              </ul>
            </section>
          );
        })}
      </div>

      <Panel title="Add a task">
        <ActionForm action={addTaskAction.bind(null, path)} submitLabel="Add task" pendingLabel="Adding…">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Task" htmlFor="task-title">
              <input id="task-title" name="title" required className={inputClass} />
            </Field>
            <Field label="Milestone" htmlFor="task-milestone">
              <select
                id="task-milestone"
                name="milestoneId"
                defaultValue={current?.id ?? milestones[0].id}
                className={inputClass}
              >
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.position}. {m.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Owner" htmlFor="task-owner">
              <select id="task-owner" name="ownerId" defaultValue="" className={inputClass}>
                <option value="">Nobody yet</option>
                {ctx.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Due" htmlFor="task-due">
              <input id="task-due" name="dueOn" type="date" className={inputClass} />
            </Field>
          </div>
        </ActionForm>
      </Panel>
    </div>
  );
}

async function MilestonesTab({
  ctx,
  path,
  viewerKind,
}: {
  ctx: TeamContext;
  path: string;
  viewerKind: ViewerKind;
}) {
  if (!ctx.project) return <EmptyState>Your project is being set up.</EmptyState>;
  const milestones = await getMilestones(ctx.project.id);
  const supabase = await createClient();
  const { data: reviews } = await supabase
    .from("reviews")
    .select("id, milestone_id, decision, comments, created_at, mentor_id")
    .in(
      "milestone_id",
      milestones.map((m) => m.id),
    )
    .order("created_at", { ascending: false });
  const canReview = viewerKind !== "student";
  const allApproved = milestones.length > 0 && milestones.every((m) => m.status === "approved");

  return (
    <div className="space-y-6">
      <Trail milestones={milestones} />

      <Panel title="Your research question">
        {viewerKind === "student" ? (
          <ActionForm
            action={updateProjectAction.bind(null, path)}
            submitLabel="Save"
            successMessage="Saved"
            submitVariant="outline"
          >
            <input type="hidden" name="projectId" value={ctx.project.id} />
            <Field label="Question" htmlFor="project-question" hint="One real question, small enough to finish this cohort.">
              <input
                id="project-question"
                name="question"
                defaultValue={ctx.project.question ?? ""}
                maxLength={300}
                className={inputClass}
              />
            </Field>
            <Field label="Summary" htmlFor="project-summary">
              <textarea
                id="project-summary"
                name="summary"
                rows={3}
                defaultValue={ctx.project.summary ?? ""}
                className={inputClass}
              />
            </Field>
          </ActionForm>
        ) : (
          <p className="text-sm text-graphite">
            {ctx.project.question ?? "The team hasn't written its question yet."}
          </p>
        )}
      </Panel>

      <ol className="space-y-8">
        {milestones.map((m) => {
          const mReviews = (reviews ?? []).filter((r) => r.milestone_id === m.id);
          return (
            <li key={m.id} className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-ink">
                    {m.position}. {m.title}
                  </h3>
                  <p className="text-pencil text-xs">
                    {MILESTONE_LABEL[m.status]}
                    {m.due_on && ` · due ${new Date(m.due_on).toLocaleDateString()}`}
                  </p>
                </div>
                {viewerKind === "student" &&
                  (m.status === "open" || m.status === "changes_requested") && (
                    <form action={submitMilestoneAction.bind(null, path, m.id)}>
                      <Button type="submit">Submit for review</Button>
                    </form>
                  )}
              </div>

              {canReview && m.status === "submitted" && (
                <div className="mt-4 border-t border-rule pt-4">
                  <ActionForm
                    action={decideMilestoneAction.bind(null, path)}
                    submitLabel="Send review"
                    pendingLabel="Sending…"
                  >
                    <input type="hidden" name="milestoneId" value={m.id} />
                    <fieldset className="flex gap-4 text-sm">
                      <legend className="sr-only">Decision</legend>
                      <label className="flex items-center gap-2">
                        <input type="radio" name="decision" value="approved" defaultChecked /> Approve
                      </label>
                      <label className="flex items-center gap-2">
                        <input type="radio" name="decision" value="changes_requested" /> Request changes
                      </label>
                    </fieldset>
                    <Field label="Comments" htmlFor={`comments-${m.id}`}>
                      <textarea id={`comments-${m.id}`} name="comments" rows={3} className={inputClass} />
                    </Field>
                  </ActionForm>
                </div>
              )}

              {mReviews.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {mReviews.map((r) => (
                    <li key={r.id} className="rounded-control bg-paper p-3 text-sm">
                      <p className="text-xs text-pencil">
                        {r.decision === "approved" ? "Approved" : "Changes requested"} by{" "}
                        {ctx.names.get(r.mentor_id)?.name ?? "your mentor"} ·{" "}
                        {new Date(r.created_at).toLocaleDateString()}
                      </p>
                      {r.comments && <p className="mt-1 text-graphite">{r.comments}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>

      {canReview && allApproved && ctx.project.status !== "complete" && (
        <Panel title="Finish the project">
          <p className="text-pencil mb-3 text-sm">
            Every milestone is approved. Marking the project complete drafts its project page
            and issues each member a certificate.
          </p>
          <form action={completeProjectAction.bind(null, path, ctx.project.id)}>
            <Button type="submit">Mark project complete</Button>
          </form>
        </Panel>
      )}
    </div>
  );
}

async function NotesTab({ ctx }: { ctx: TeamContext }) {
  if (!ctx.project) return <EmptyState>Notes open once your project is set up.</EmptyState>;
  const supabase = await createClient();
  const { data } = await supabase
    .from("notes")
    .select("content")
    .eq("project_id", ctx.project.id)
    .maybeSingle();
  const content = (data?.content ?? {}) as { text?: string };
  return <NotesEditor projectId={ctx.project.id} initial={content.text ?? ""} />;
}

async function SourcesTab({ ctx, path }: { ctx: TeamContext; path: string }) {
  if (!ctx.project) return <EmptyState>Sources open once your project is set up.</EmptyState>;
  const supabase = await createClient();
  const { data: sources } = await supabase
    .from("sources")
    .select("id, title, authors, year, url, citation_apa")
    .eq("project_id", ctx.project.id)
    .order("title");
  return (
    <div className="space-y-6">
      <ul className="divide-y divide-rule rounded-panel border border-rule bg-sheet">
        {(sources ?? []).map((s) => (
          <li key={s.id} className="flex items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="font-mono text-xs leading-5 break-words text-graphite">{s.citation_apa}</p>
              {s.url && (
                <a href={s.url} target="_blank" rel="noreferrer" className="text-xs text-highlighter underline-offset-2 hover:underline">
                  Open source
                </a>
              )}
            </div>
            <form action={deleteSourceAction.bind(null, path, s.id)}>
              <Button type="submit" size="icon-xs" variant="ghost" aria-label={`Remove ${s.title}`}>
                <Trash2 aria-hidden />
              </Button>
            </form>
          </li>
        ))}
        {!sources?.length && <li className="text-pencil p-4 text-sm">No sources yet. Cite as you go.</li>}
      </ul>
      <Panel title="Add a source">
        <ActionForm action={addSourceAction.bind(null, path)} submitLabel="Add source" pendingLabel="Adding…">
          <input type="hidden" name="projectId" value={ctx.project.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" htmlFor="src-title">
              <input id="src-title" name="title" required className={inputClass} />
            </Field>
            <Field label="Authors" htmlFor="src-authors" hint="Surname, initials. Separate with commas.">
              <input id="src-authors" name="authors" className={inputClass} />
            </Field>
            <Field label="Year" htmlFor="src-year">
              <input id="src-year" name="year" inputMode="numeric" maxLength={4} className={inputClass} />
            </Field>
            <Field label="Link" htmlFor="src-url">
              <input id="src-url" name="url" type="url" placeholder="https://" className={inputClass} />
            </Field>
          </div>
        </ActionForm>
      </Panel>
    </div>
  );
}

async function FilesTab({ ctx, path }: { ctx: TeamContext; path: string }) {
  if (!ctx.project) return <EmptyState>Files open once your project is set up.</EmptyState>;
  const supabase = await createClient();
  const { data: files } = await supabase
    .from("files")
    .select("id, storage_path")
    .eq("project_id", ctx.project.id)
    .order("storage_path", { ascending: false });
  const paths = (files ?? []).map((f) => f.storage_path);
  const { data: signed } = paths.length
    ? await supabase.storage.from("project-files").createSignedUrls(paths, 60 * 10)
    : { data: [] };
  const urlFor = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  return (
    <div className="space-y-6">
      <ul className="divide-y divide-rule rounded-panel border border-rule bg-sheet">
        {(files ?? []).map((f) => {
          const name = f.storage_path.split("/").pop()?.replace(/^\d+-/, "") ?? f.storage_path;
          const url = urlFor.get(f.storage_path);
          return (
            <li key={f.id} className="flex items-center justify-between gap-3 px-4 py-3">
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" className="truncate text-sm text-ink hover:underline">
                  {name}
                </a>
              ) : (
                <span className="truncate text-sm text-ink">{name}</span>
              )}
              <form action={deleteFileAction.bind(null, path, f.id, f.storage_path)}>
                <Button type="submit" size="icon-xs" variant="ghost" aria-label={`Delete ${name}`}>
                  <Trash2 aria-hidden />
                </Button>
              </form>
            </li>
          );
        })}
        {!files?.length && <li className="text-pencil p-4 text-sm">No files yet.</li>}
      </ul>
      <Panel title="Upload a file">
        <UploadForm
          action={uploadFileAction.bind(null, path)}
          projectId={ctx.project.id}
          fileField="file"
          maxMb={20}
          required
          submitLabel="Upload"
          pendingLabel="Uploading…"
        >
          <input type="hidden" name="projectId" value={ctx.project.id} />
          <Field label="File" htmlFor="file-input" hint="Up to 20 MB. Only your team, mentor and admins can open it.">
            <input id="file-input" name="file" type="file" required className="text-sm text-graphite" />
          </Field>
        </UploadForm>
      </Panel>
    </div>
  );
}

async function CheckInsTab({
  ctx,
  path,
  viewerId,
  viewerKind,
}: {
  ctx: TeamContext;
  path: string;
  viewerId: string;
  viewerKind: ViewerKind;
}) {
  const supabase = await createClient();
  const { data: checkIns } = await supabase
    .from("check_ins")
    .select("id, scheduled_at, meeting_url")
    .eq("team_id", ctx.team.id)
    .order("scheduled_at", { ascending: false })
    .limit(12);
  const ids = (checkIns ?? []).map((c) => c.id);
  const { data: updates } = ids.length
    ? await supabase
        .from("progress_updates")
        .select("id, check_in_id, student_id, did, next, stuck")
        .in("check_in_id", ids)
    : { data: [] };
  const now = requestNow();

  return (
    <div className="space-y-6">
      <Panel title="Schedule a check-in">
        <ActionForm
          action={scheduleCheckInAction.bind(null, path)}
          submitLabel="Schedule"
          pendingLabel="Scheduling…"
          successMessage="Scheduled. The next check-in shows on everyone's Home."
        >
          <input type="hidden" name="teamId" value={ctx.team.id} />
          <TzOffsetInput />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="When" htmlFor="ci-when">
              <input id="ci-when" name="scheduledAt" type="datetime-local" required className={inputClass} />
            </Field>
            <Field label="Google Meet link" htmlFor="ci-url" hint="Create one at meet.google.com and paste it here.">
              <input id="ci-url" name="meetingUrl" type="url" placeholder="https://meet.google.com/…" className={inputClass} />
            </Field>
          </div>
        </ActionForm>
      </Panel>

      <ol className="space-y-8">
        {(checkIns ?? []).map((c) => {
          const at = new Date(c.scheduled_at);
          const past = at.getTime() < now;
          const cUpdates = (updates ?? []).filter((u) => u.check_in_id === c.id);
          const mine = cUpdates.find((u) => u.student_id === viewerId);
          return (
            <li key={c.id} className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">
                  <LocalTime at={c.scheduled_at} />
                  {!past && <span className="text-pencil ml-2 text-xs font-normal">Upcoming</span>}
                </p>
                {c.meeting_url && !past && (
                  <a href={c.meeting_url} target="_blank" rel="noreferrer" className="text-sm text-highlighter hover:underline">
                    Join call
                  </a>
                )}
              </div>

              {cUpdates.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {cUpdates.map((u) => (
                    <li key={u.id} className="rounded-control bg-paper p-3 text-sm">
                      <p className="text-xs font-medium text-graphite">
                        {u.student_id === viewerId ? "You" : (ctx.names.get(u.student_id)?.name ?? "Teammate")}
                      </p>
                      <p className="text-graphite"><span className="text-pencil">Did:</span> {u.did}</p>
                      <p className="text-graphite"><span className="text-pencil">Next:</span> {u.next}</p>
                      {u.stuck && (
                        <p className="text-ink"><span className="text-highlighter">Stuck:</span> {u.stuck}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {viewerKind === "student" && past && (
                <details className="mt-3" open={!mine}>
                  <summary className="cursor-pointer text-sm text-graphite">
                    {mine ? "Edit your update" : "Post your update"}
                  </summary>
                  <ActionForm
                    action={postProgressAction.bind(null, path)}
                    submitLabel={mine ? "Update" : "Post update"}
                    className="mt-3"
                  >
                    <input type="hidden" name="checkInId" value={c.id} />
                    <Field label="Did" htmlFor={`did-${c.id}`}>
                      <input id={`did-${c.id}`} name="did" required defaultValue={mine?.did ?? ""} className={inputClass} />
                    </Field>
                    <Field label="Next" htmlFor={`next-${c.id}`}>
                      <input id={`next-${c.id}`} name="next" required defaultValue={mine?.next ?? ""} className={inputClass} />
                    </Field>
                    <Field label="Stuck on" htmlFor={`stuck-${c.id}`} hint="Leave blank if nothing's blocking you.">
                      <input id={`stuck-${c.id}`} name="stuck" defaultValue={mine?.stuck ?? ""} className={inputClass} />
                    </Field>
                  </ActionForm>
                </details>
              )}
            </li>
          );
        })}
        {!checkIns?.length && <EmptyState>No check-ins yet. Schedule the first one above.</EmptyState>}
      </ol>
    </div>
  );
}
