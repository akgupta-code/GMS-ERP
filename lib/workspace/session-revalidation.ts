export interface SessionRevalidationResult {
  ok: boolean;
  status: number;
  userId?: string;
}

export type SessionRevalidationOutcome = "keep" | "sign-out";

/**
 * Only a refused membership (403), a missing session (401), an unexpected body or a different user ends the workspace. A transient failure keeps the mounted tree.
 */
function classifySessionRevalidation(
  result: SessionRevalidationResult,
  userId: string
): SessionRevalidationOutcome {
  if (result.status === 401 || result.status === 403) return "sign-out";
  if (!result.ok) return "keep";
  return result.userId === userId ? "keep" : "sign-out";
}

/**
 * Classifies one session refetch without touching any state: the caller decides what a "keep" leaves mounted.
 */
export async function revalidateWorkspaceSession(
  userId: string,
  fetchSession: () => Promise<SessionRevalidationResult>
): Promise<SessionRevalidationOutcome> {
  try {
    return classifySessionRevalidation(await fetchSession(), userId);
  } catch {
    return "keep";
  }
}
