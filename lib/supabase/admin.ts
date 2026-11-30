import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/env";

// This client bypasses all Row Level Security (RLS) rules.
// It has full, unrestricted access to the database.
//
// Use ONLY for system-level operations such as:
// - background jobs and cron tasks
// - webhooks (e.g. Clerk, Stripe)
// - data migrations, repairs, and backfills
//
// This client must NEVER be used in:
// - React components
// - client-side code
// - user-facing API routes
//
// Treat this as root access. Misuse is a security bug.

export const supabaseAdmin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// system-scoped, RLS-bypassing, dangerous
