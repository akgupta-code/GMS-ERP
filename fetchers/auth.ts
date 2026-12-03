import { type WorkspaceSession, workspaceSessionSchema } from "@/lib/validations/auth";
import type { SessionRevalidationResult } from "@/lib/workspace/session-revalidation";
import type { AccessSettings, CreatedInvite } from "@/types/auth";

async function readError(response: Response): Promise<Error> {
  const body: { message?: string } = await response.json().catch(() => ({}));
  return new Error(body.message ?? "The request could not be completed.");
}

type SessionReading =
  | { ok: false; status: number }
  | { ok: true; session: WorkspaceSession | null; status: number };

/** One `/api/auth/session` read; the body is parsed only when the request succeeded. */
async function readSession(): Promise<SessionReading> {
  const response = await fetch("/api/auth/session", { cache: "no-store" });
  if (!response.ok) return { ok: false, status: response.status };
  const parsed = workspaceSessionSchema.safeParse(await response.json().catch(() => null));
  return { ok: true, session: parsed.success ? parsed.data : null, status: response.status };
}

/** The workspace session, or null when the request was refused or its body was unexpected. */
export async function fetchWorkspaceSession(): Promise<WorkspaceSession | null> {
  const reading = await readSession();
  return reading.ok ? reading.session : null;
}

/**
 * The session revalidation result; an unexpected body leaves the user id unverified, which ends
 * the workspace exactly as a different user id does.
 */
export async function fetchSessionRevalidation(): Promise<SessionRevalidationResult> {
  const reading = await readSession();
  if (!reading.ok) return { ok: false, status: reading.status };
  return { ok: true, status: reading.status, userId: reading.session?.userId };
}

export async function fetchAccessSettings(): Promise<AccessSettings> {
  const response = await fetch("/api/auth/invites", { cache: "no-store" });
  if (!response.ok) throw await readError(response);
  return response.json();
}

export async function createInvite(input: {
  role: "admin" | "employee";
  validityDays: number | null;
}): Promise<CreatedInvite> {
  const response = await fetch("/api/auth/invites", {
    body: JSON.stringify(input),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
  if (!response.ok) throw await readError(response);
  return response.json();
}

export interface AuthCommandResult {
  /** False when the server refused the command; a transport failure throws instead. */
  ok: boolean;
}

export interface InviteActivationResult {
  /** The refusal shown to the user when the invite could not be activated. */
  message?: string;
  ok: boolean;
  /** The Auth account an administrator must reconcile; present on ambiguous failures. */
  requestId?: string;
  /** The invited role, read on success to pick the post-activation destination. */
  role?: "admin" | "employee";
}

export async function activateInvite(input: {
  email: string;
  password: string;
  token: string;
}): Promise<InviteActivationResult> {
  const response = await fetch("/api/auth/invites/activate", {
    body: JSON.stringify(input),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
  if (!response.ok) {
    const body: { message?: string; requestId?: string } = await response.json();
    return { message: body.message, ok: false, requestId: body.requestId };
  }
  const { role }: { role?: "admin" | "employee" } = await response.json();
  return { ok: true, role };
}

export async function bootstrapAdmin(input: {
  bootstrapSecret: string;
}): Promise<AuthCommandResult> {
  const response = await fetch("/api/auth/bootstrap", {
    body: JSON.stringify(input),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
  return { ok: response.ok };
}

export async function changePassword(input: {
  currentPassword: string;
  password: string;
}): Promise<void> {
  const response = await fetch("/api/auth/password", {
    body: JSON.stringify(input),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
  if (!response.ok) throw await readError(response);
}

export async function resetPassword(input: { password: string }): Promise<AuthCommandResult> {
  const response = await fetch("/api/auth/password/reset", {
    body: JSON.stringify(input),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
  return { ok: response.ok };
}

export async function deleteInvite(inviteId: string): Promise<void> {
  const response = await fetch(`/api/auth/invites/${inviteId}`, { method: "DELETE" });
  if (!response.ok) throw await readError(response);
}

export async function updateMembership(input: {
  status: "active" | "suspended";
  userId: string;
}): Promise<void> {
  const response = await fetch(`/api/auth/memberships/${input.userId}`, {
    body: JSON.stringify({ status: input.status }),
    headers: { "content-type": "application/json" },
    method: "PATCH",
  });
  if (!response.ok) throw await readError(response);
}
