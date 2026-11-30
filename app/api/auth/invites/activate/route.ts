import { createHash } from "node:crypto";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { inviteActivationSchema } from "@/lib/validations/auth";

const MAX_BODY_BYTES = 65_536;

const ACTIVATION_FAILURE_MESSAGE =
  "Invite could not be activated. Check the link or contact an administrator.";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return createErrorResponse("FORBIDDEN", "Invalid invite.", 403);

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Activation request is too large.", 413);
  if (body === null) return createErrorResponse("VALIDATION_ERROR", "Invalid invite.", 400);
  const parsed = inviteActivationSchema.safeParse(body);
  if (!parsed.success) return createErrorResponse("VALIDATION_ERROR", "Invalid invite.", 400);

  const tokenHash = createHash("sha256").update(parsed.data.token.toLowerCase()).digest("hex");
  const { data: inviteRole, error: validationError } = await supabaseAdmin.rpc("is_invite_valid", {
    p_token_hash: `\\x${tokenHash}`,
  });
  if (validationError || (inviteRole !== "admin" && inviteRole !== "employee")) {
    return createErrorResponse("VALIDATION_ERROR", ACTIVATION_FAILURE_MESSAGE, 400);
  }

  const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email: parsed.data.email,
    // Admin-created users are confirmed so they can sign in even while global email
    // confirmations remain enabled. This does not verify ownership of the submitted address.
    email_confirm: true,
    password: parsed.data.password,
  });
  if (createError || !created.user) {
    return createErrorResponse("VALIDATION_ERROR", ACTIVATION_FAILURE_MESSAGE, 400);
  }

  const { data: activatedRole, error: activationError } = await supabaseAdmin.rpc(
    "activate_invite",
    {
      p_token_hash: `\\x${tokenHash}`,
      p_user_id: created.user.id,
    }
  );
  if (!activationError && activatedRole === inviteRole) {
    return Response.json({ activated: true, role: inviteRole }, { status: 201 });
  }

  // The RPC may have committed before its response was lost. Reconcile by the new Auth ID;
  // never delete an account when commit state is ambiguous.
  const { data: membership, error: membershipLookupError } = await supabaseAdmin
    .from("memberships")
    .select("role, status")
    .eq("user_id", created.user.id)
    .maybeSingle();
  if (membershipLookupError) {
    logDatabaseError({
      error: membershipLookupError,
      method: "POST",
      route: "/api/auth/invites/activate",
    });
    // `requestId` and `reconciliationRequired` are extra fields the activation form reads to
    // show the account id an administrator needs, so this answer is built by hand.
    return Response.json(
      {
        code: "DATABASE_ERROR",
        message: "Activation status is unclear. Contact an administrator before retrying.",
        reconciliationRequired: true,
        requestId: created.user.id,
        success: false,
      },
      { status: 503 }
    );
  }
  if (membership?.status === "active" && membership.role === inviteRole) {
    return Response.json({ activated: true, role: inviteRole }, { status: 201 });
  }
  logDatabaseError({
    error: activationError ?? "activate_invite did not confirm the created membership",
    method: "POST",
    route: "/api/auth/invites/activate",
  });
  return Response.json(
    {
      code: "SERVER_ERROR",
      message: "Account creation needs administrator reconciliation. Do not retry this invite yet.",
      reconciliationRequired: true,
      requestId: created.user.id,
      success: false,
    },
    { status: 503 }
  );
}
