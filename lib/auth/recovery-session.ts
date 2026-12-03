import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const RECOVERY_METHOD = "recovery";

function isRecoveryEntry(entry: unknown): boolean {
  if (typeof entry === "string") return entry === RECOVERY_METHOD;
  return typeof entry === "object" && entry !== null && "method" in entry
    ? entry.method === RECOVERY_METHOD
    : false;
}

/**
 * True when the verified session came from a password-reset link. The callback exchanges that link's
 * code with the PKCE flow, and Auth records the verification type as the `recovery` method in the
 * token's `amr` claim. A password sign-in records `password`, so a session holder who knows only the
 * session cannot pass this check. Claims come from `getClaims()`, which verifies the token.
 */
export async function hasRecoverySession(): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return false;
  const amr: unknown = data.claims.amr;
  return Array.isArray(amr) && amr.some(isRecoveryEntry);
}
