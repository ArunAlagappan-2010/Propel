/** Storage paths for project files: `<project id>/[prefix-]<time>-<safe name>`. */
export function storagePathFor(projectId: string, fileName: string, now: number, prefix = ""): string {
  const safe = fileName.replace(/[^\w.\-]+/g, "_").slice(-100) || "file";
  return `${projectId}/${prefix}${now}-${safe}`;
}

/** True only for a file sitting directly in this project's folder. */
export function isProjectPath(projectId: string, path: string): boolean {
  const [folder, name, ...rest] = path.split("/");
  return folder === projectId && !!name && name !== ".." && rest.length === 0;
}
