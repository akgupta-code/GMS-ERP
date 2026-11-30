import { timingSafeEqual } from "node:crypto";
import { env } from "@/env";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { bootstrapClaimSchema } from "@/lib/validations/auth";

const MAX_BODY_BYTES = 65_536;

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  if (!env.GRANITE_BOOTSTRAP_SECRET) {
    return createErrorResponse("NOT_FOUND", "Initial setup is unavailable.", 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge) return createErrorResponse("VALIDATION_ERROR", "Setup request is too large.", 413);
  if (body === null) return createErrorResponse("VALIDATION_ERROR", "Invalid setup request.", 400);
  const parsed = bootstrapClaimSchema.safeParse(body);
  if (!parsed.success)
    return createErrorResponse("VALIDATION_ERROR", "Invalid setup request.", 400);

  const suppliedSecret = Buffer.from(parsed.data.bootstrapSecret);
  const configuredSecret = Buffer.from(env.GRANITE_BOOTSTRAP_SECRET);
  if (
    suppliedSecret.length !== configuredSecret.length ||
    !timingSafeEqual(suppliedSecret, configuredSecret)
  ) {
    return createErrorResponse("NOT_FOUND", "Initial setup is unavailable.", 404);
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user || !user.email_confirmed_at) {
    return createErrorResponse(
      "UNAUTHENTICATED",
      "Sign in with a confirmed Dashboard-created account first.",
      401
    );
  }
  const { error: claimError } = await supabaseAdmin.rpc("bootstrap_first_admin", {
    p_user_id: user.id,
  });
  if (claimError) {
    return createErrorResponse(
      "CONFLICT",
      "Initial administrator claim could not be completed.",
      409
    );
  }
  return Response.json({ bootstrapped: true }, { status: 201 });
}
