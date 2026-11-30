import { SIGN_IN_DESTINATION_PATH } from "@/constants/auth";
import type { MembershipSession } from "@/lib/auth/require-membership";

/** What the sign-in screen does for a visitor, decided on the server before it renders. */
export type SignInEntry = { redirectTo: string } | { startAtMfa: boolean };

/**
 * The sign-in screen belongs to visitors who still have to sign in. This mirrors
 * `components/auth/login-flow.tsx` after a successful sign-in: an admin with no authenticator
 * enrols first, a member still at AAL1 is asked for a code, and everyone else is already in.
 *
 * A signed-in visitor without an active membership has no session to resolve, so they keep
 * seeing the sign-in screen, which is what the route did before.
 */
export function resolveSignInEntry(session: MembershipSession | null): SignInEntry {
  if (!session) return { startAtMfa: false };
  if (session.role === "admin" && !session.hasTotp) return { redirectTo: "/settings/security" };
  if (session.requiresMfa && !session.aal2) return { startAtMfa: true };
  return { redirectTo: SIGN_IN_DESTINATION_PATH };
}
