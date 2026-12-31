import Link from "next/link";
import { Suspense } from "react";
import { FileCode2, FileText, Link2, BookOpen } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getNames } from "@/lib/auth/session";
import {
  addLinkAction,
  addSourceAction,
  checkGoogleFileAction,
  deleteFileAction,
  deleteSourceAction,
} from "@/lib/actions/library";
import {
  getContributions,
  getLibrary,
  type Library,
  type LibraryFile,
  type Paper,
  type Share,
} from "@/lib/library/data";
import { googlePreviewUrl, parseGoogleFile } from "@/lib/library/links";
import { ActionForm, Field, inputClass } from "@/components/forms/action-form";
import { UploadForm } from "@/components/forms/upload-form";
import { EmptyState, Panel } from "@/components/layout/app-shell";
import { cn } from "@/lib/utils";
import { TextView } from "./code-view";
import { FileView } from "./file-view";
import { CheckGoogleButton, DeleteButton } from "./row-actions";
import { UploadButton } from "./upload";
import { VersionSelect } from "./version-select";
import { ViewerFrame } from "./viewer-frame";

type Search = { open?: string | string[]; v?: string | string[] };
type Person = { id: string; name: string };
type Names = Map<string, { name: string }>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Everything a project is made of: who wrote what, its papers, its code and
 * its documents, with a pane that opens any of them for reading. Used by the
 * student's My projects and by the team space mentors and admins see.
 */
export async function ProjectLibrary({
  projectId,
  members,
  basePath,
  viewerId,
  canDeleteAll,
  search,
}: {
  projectId: string;
  members: Person[];
  basePath: string;
  viewerId: string;
  canDeleteAll: boolean;
  search: Search;
}) {
  const library = await getLibrary(projectId);
  const names = await getNames([
    ...members.map((m) => m.id),
    ...library.papers.map((p) => p.added_by),
    ...library.files.flatMap((f) => [f.added_by, ...f.versions.map((v) => v.author_id)]),
  ]);
  const [openKind, openId] = (one(search.open) ?? "").split(":");
  const file = openKind === "file" ? library.files.find((f) => f.id === openId) : undefined;
  const paper = openKind === "paper" ? library.papers.find((p) => p.id === openId && p.storage_path) : undefined;
  const reading = Boolean(file || paper);
  const shared = { projectId, basePath, viewerId, canDeleteAll, names, openId: reading ? openId : undefined };

  return (
    <div
      className={cn(
        reading &&
          "lg:mx-[calc((100%-min(100vw-4rem,84rem))/2)] lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-8",
      )}
    >
      <div className={cn("flex min-w-0 flex-col gap-14", reading && "max-lg:hidden")}>
        <Panel title="Contributions">
          <Suspense fallback={<EmptyState>Comparing versions…</EmptyState>}>
            <Contributions library={library} members={members} names={names} viewerId={viewerId} />
          </Suspense>
        </Panel>
        <PaperSection papers={library.papers} {...shared} />
        <FileSection kind="code" files={library.files} {...shared} />
        <FileSection kind="document" files={library.files} {...shared} />
      </div>

      {file && (
        <FileReader
          key={file.id}
          file={file}
          library={library}
          version={one(search.v)}
          projectId={projectId}
          basePath={basePath}
          names={names}
          viewerId={viewerId}
        />
      )}
      {paper && <PaperReader key={paper.id} paper={paper} basePath={basePath} />}
    </div>
  );
}

const nameFor = (id: string | null, names: Names, viewerId: string) =>
  id === viewerId ? "You" : ((id && names.get(id)?.name) ?? "Former teammate");
const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;

async function Contributions({
  library,
  members,
  names,
  viewerId,
}: {
  library: Library;
  members: Person[];
  names: Names;
  viewerId: string;
}) {
  const { overall } = await getContributions(library, members.map((m) => m.id));
  const started = overall.some((s) => s.words > 0);
  return (
    <>
      <ul className="flex max-w-2xl flex-col gap-4">
        {overall.map((s) => (
          <li key={s.id ?? "former"}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-ink">{nameFor(s.id, names, viewerId)}</span>
              <span className="shrink-0 text-graphite tabular-nums">{started ? `${s.percent}%` : "No text yet"}</span>
            </div>
            <div aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-smudge">
              <div className="h-full rounded-full bg-highlighter" style={{ width: `${s.percent}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-pencil">
              {plural(s.words, "word")}, {plural(s.saves, "save")}, {plural(s.papers, "paper")}
            </p>
          </li>
        ))}
      </ul>
      <p className="max-w-2xl text-xs text-pencil">
        An estimate: each person&apos;s share of the words in the code and documents below. New words
        count for whoever saves them, so save your own changes. Papers, pictures and data files
        don&apos;t count.
      </p>
    </>
  );
}

type SectionProps = {
  projectId: string;
  basePath: string;
  viewerId: string;
  canDeleteAll: boolean;
  names: Names;
  openId?: string;
};

const rowClass = "flex items-center justify-between gap-3 border-b border-rule py-2.5";

function Row({
  icon,
  title,
  note,
  href,
  external,
  current,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  href?: string;
  external?: boolean;
  current?: boolean;
  children?: React.ReactNode;
}) {
  const body = (
    <>
      <span className={cn("shrink-0 text-pencil [&_svg]:size-4", current && "text-highlighter")}>{icon}</span>
      <span className="min-w-0">
        <span className={cn("block truncate text-sm text-ink", href && "group-hover/row:underline", current && "font-medium")}>{title}</span>
        <span className="block truncate text-xs text-pencil">{note}</span>
      </span>
    </>
  );
  const cls = "group/row flex min-w-0 flex-1 items-center gap-3 rounded-control";
  return (
    <li className={rowClass}>
      {!href ? (
        <div className={cls}>{body}</div>
      ) : external ? (
        <a href={href} target="_blank" rel="noreferrer" className={cls}>{body}</a>
      ) : (
        <Link href={href} scroll={false} aria-current={current ? "true" : undefined} className={cls}>{body}</Link>
      )}
      {children}
    </li>
  );
}

function AddDetails({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="max-w-2xl">
      <summary className="w-fit cursor-pointer text-sm text-graphite hover:text-ink">{label}</summary>
      <div className="pt-4">{children}</div>
    </details>
  );
}

function PaperSection({ papers, projectId, basePath, viewerId, names, openId }: SectionProps & { papers: Paper[] }) {
  return (
    <Panel title="Research papers">
      {papers.length ? (
        <ul>
          {papers.map((p) => (
            <Row
              key={p.id}
              icon={<BookOpen aria-hidden />}
              title={p.title}
              note={[p.authors, p.year, `added by ${nameFor(p.added_by, names, viewerId)}`].filter(Boolean).join(", ")}
              href={p.storage_path ? `${basePath}?open=paper:${p.id}` : (p.url ?? undefined)}
              external={!p.storage_path}
              current={openId === p.id}
            >
              <DeleteButton name={p.title} action={deleteSourceAction.bind(null, basePath, p.id)} />
            </Row>
          ))}
        </ul>
      ) : (
        <EmptyState>No papers yet. Add each one as you read it, so your citations are ready at the end.</EmptyState>
      )}
      <AddDetails label="Add a paper">
        <UploadForm
          action={addSourceAction.bind(null, basePath)}
          projectId={projectId}
          fileField="pdf"
          pathPrefix="paper-"
          maxMb={20}
          submitLabel="Add paper"
          pendingLabel="Adding…"
          successMessage="Added."
        >
          <input type="hidden" name="projectId" value={projectId} />
          <Field label="Title" htmlFor="paper-title">
            <input id="paper-title" name="title" required maxLength={300} className={inputClass} />
          </Field>
          <Field label="Authors" htmlFor="paper-authors" hint="Surname, initials. Separate with commas.">
            <input id="paper-authors" name="authors" maxLength={300} className={inputClass} />
          </Field>
          <Field label="Year" htmlFor="paper-year">
            <input id="paper-year" name="year" inputMode="numeric" maxLength={4} className={inputClass} />
          </Field>
          <Field label="Link" htmlFor="paper-url">
            <input id="paper-url" name="url" type="url" placeholder="https://" className={inputClass} />
          </Field>
          <Field label="PDF" htmlFor="paper-pdf" hint="Optional, up to 20 MB. With a PDF, your team can read it here.">
            <input id="paper-pdf" name="pdf" type="file" accept="application/pdf,.pdf" className="w-full text-sm text-graphite" />
          </Field>
        </UploadForm>
      </AddDetails>
    </Panel>
  );
}

const SECTION = {
  code: {
    title: "Code",
    empty: "No code yet. If your project needs a program, upload its files here.",
    upload: "Upload code",
    link: "Add a link to code",
    placeholder: "https://github.com/…",
    hint: "Your team can open the link from here. To count towards contributions, upload the files.",
  },
  document: {
    title: "Documents",
    empty: "No documents yet. Upload a file, or link a Google Doc.",
    upload: "Upload documents",
    link: "Add a link to a document",
    placeholder: "https://docs.google.com/document/…",
    hint: "For Google Docs, share it with \"Anyone with the link\" so Propel can show it and count new words.",
  },
} as const;

function FileSection({
  kind,
  files,
  projectId,
  basePath,
  viewerId,
  canDeleteAll,
  names,
  openId,
}: SectionProps & { kind: "code" | "document"; files: LibraryFile[] }) {
  const text = SECTION[kind];
  const list = files.filter((f) => f.kind === kind);
  return (
    <Panel title={text.title}>
      {list.length ? (
        <ul>
          {list.map((f) => {
            const external = Boolean(f.url) && !parseGoogleFile(f.url!);
            const latest = f.versions[0];
            const by = nameFor(latest ? latest.author_id : f.added_by, names, viewerId);
            return (
              <Row
                key={f.id}
                icon={f.url ? <Link2 aria-hidden /> : kind === "code" ? <FileCode2 aria-hidden /> : <FileText aria-hidden />}
                title={f.title}
                note={
                  external
                    ? `${new URL(f.url!).hostname}, added by ${by}`
                    : `${latest ? "Saved" : "Added"} by ${by}${f.versions.length > 1 ? `, ${f.versions.length} versions` : ""}`
                }
                href={external ? f.url! : `${basePath}?open=file:${f.id}`}
                external={external}
                current={openId === f.id}
              >
                {(canDeleteAll || f.added_by === viewerId) && (
                  <DeleteButton name={f.title} action={deleteFileAction.bind(null, basePath, f.id)} />
                )}
              </Row>
            );
          })}
        </ul>
      ) : (
        <EmptyState>{text.empty}</EmptyState>
      )}
      <div className="space-y-2">
        <UploadButton path={basePath} projectId={projectId} kind={kind} label={text.upload} />
        <p className="text-xs text-pencil">
          Up to 20 MB each. Upload a file again with the same name to save a new version.
        </p>
      </div>
      <AddDetails label={text.link}>
        <ActionForm
          action={addLinkAction.bind(null, basePath)}
          submitLabel="Add link"
          pendingLabel="Adding…"
        >
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="kind" value={kind} />
          <Field label="Name" htmlFor={`${kind}-link-title`}>
            <input id={`${kind}-link-title`} name="title" required maxLength={300} className={inputClass} />
          </Field>
          <Field label="Link" htmlFor={`${kind}-link-url`} hint={text.hint}>
            <input id={`${kind}-link-url`} name="url" type="url" required placeholder={text.placeholder} className={inputClass} />
          </Field>
        </ActionForm>
      </AddDetails>
    </Panel>
  );
}

async function signedUrls(storagePath: string, name: string) {
  const supabase = await createClient();
  const bucket = supabase.storage.from("project-files");
  const [{ data: view }, { data: download }] = await Promise.all([
    bucket.createSignedUrl(storagePath, 60 * 60),
    bucket.createSignedUrl(storagePath, 60 * 60, { download: name }),
  ]);
  return { view: view?.signedUrl, download: download?.signedUrl };
}

const missing = <p className="p-6 text-sm text-graphite">This file is no longer in storage. Upload it again.</p>;

async function FileReader({
  file,
  library,
  version,
  projectId,
  basePath,
  names,
  viewerId,
}: {
  file: LibraryFile;
  library: Library;
  version: string | undefined;
  projectId: string;
  basePath: string;
  names: Names;
  viewerId: string;
}) {
  const href = `${basePath}?open=file:${file.id}`;
  const shown = file.versions.find((v) => v.id === version) ?? file.versions[0];
  const google = file.url ? parseGoogleFile(file.url) : null;
  const old = Boolean(shown && shown.id !== file.versions[0].id);
  const name = shown?.file_name ?? file.title;

  let body: React.ReactNode = missing;
  let download: string | undefined;
  if (google && !old) {
    body = (
      <iframe
        src={googlePreviewUrl(google)}
        title={file.title}
        referrerPolicy="no-referrer"
        className="block h-full w-full border-0 bg-white"
      />
    );
  } else if (google && shown) {
    const supabase = await createClient();
    const { data } = await supabase.from("file_versions").select("content_text").eq("id", shown.id).maybeSingle();
    body = <TextView text={data?.content_text ?? ""} name={file.title} />;
  } else if (shown?.storage_path) {
    const urls = await signedUrls(shown.storage_path, name);
    download = urls.download;
    if (urls.view) body = <FileView key={shown.id} url={urls.view} name={name} />;
  }

  return (
    <ViewerFrame
      title={file.title}
      closeHref={basePath}
      downloadUrl={download}
      linkUrl={file.url ?? undefined}
      details={
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            {shown ? (
              <VersionSelect
                current={shown.id}
                versions={file.versions.map((v, i) => ({
                  id: v.id,
                  by: nameFor(v.author_id, names, viewerId),
                  at: v.created_at,
                  href: i === 0 ? href : `${href}&v=${v.id}`,
                }))}
              />
            ) : (
              <p className="text-xs text-pencil">Added by {nameFor(file.added_by, names, viewerId)}</p>
            )}
            {google ? (
              google.app !== "spreadsheets" && (
                <CheckGoogleButton action={checkGoogleFileAction.bind(null, basePath, file.id)} />
              )
            ) : (
              <UploadButton path={basePath} projectId={projectId} kind={file.kind} fileId={file.id} label="New version" size="xs" />
            )}
          </div>
          <Suspense fallback={null}>
            <WrittenBy library={library} fileId={file.id} names={names} viewerId={viewerId} />
          </Suspense>
        </div>
      }
    >
      {body}
    </ViewerFrame>
  );
}

async function WrittenBy({
  library,
  fileId,
  names,
  viewerId,
}: {
  library: Library;
  fileId: string;
  names: Names;
  viewerId: string;
}) {
  const only = { ...library, files: library.files.filter((f) => f.id === fileId) };
  const shares: Share[] = (await getContributions(only, [])).perFile.get(fileId) ?? [];
  if (!shares.some((s) => s.words > 0)) return null;
  return (
    <p className="text-xs text-graphite">
      Written by {shares.filter((s) => s.words > 0).map((s) => `${nameFor(s.id, names, viewerId)} ${s.percent}%`).join(", ")}
    </p>
  );
}

async function PaperReader({ paper, basePath }: { paper: Paper; basePath: string }) {
  const name = `${paper.title}.pdf`;
  const urls = await signedUrls(paper.storage_path!, name);
  return (
    <ViewerFrame
      title={paper.title}
      closeHref={basePath}
      downloadUrl={urls.download}
      linkUrl={paper.url ?? undefined}
      details={<p className="text-xs break-words text-graphite">{paper.citation_apa}</p>}
    >
      {urls.view ? <FileView url={urls.view} name={name} /> : missing}
    </ViewerFrame>
  );
}
