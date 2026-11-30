import type { WorkspaceEntry } from "@/lib/validations/workspace-entry";

/** Adds the entry's query parameters to the route that opens the workspace at `basePath`. */
export function getWorkspaceEntryPath(entry: WorkspaceEntry, basePath: string): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(entry)) {
    if (value !== undefined) params.set(key, value);
  }
  return `${basePath}?${params.toString()}`;
}
