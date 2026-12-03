import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/env";

export type CurrentPasswordResult = "valid" | "invalid" | "rate_limited" | "unavailable";

interface VerifyCurrentPasswordInput {
  email: string | null;
  password: string;
  userId: string;
}

/**
 * Checks a password by signing in with a client that holds no session: nothing is persisted, refreshed
 * or read from cookies, so the caller's session cookies are never touched. The session that sign-in
 * creates is revoked before the answer returns, and the account it reaches must be the caller's.
 */
export async function verifyCurrentPassword({
  email,
  password,
  userId,
}: VerifyCurrentPasswordInput): Promise<CurrentPasswordResult> {
  if (!email) return "unavailable";
  const client = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    }
  );
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials") return "invalid";
    if (error.code === "over_request_rate_limit") return "rate_limited";
    return "unavailable";
  }
  await client.auth.signOut({ scope: "local" });
  return data.user?.id === userId ? "valid" : "unavailable";
}
