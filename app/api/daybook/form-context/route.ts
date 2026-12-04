import { daybookRpcError, daybookUnavailableError } from "@/lib/api/daybook-errors";
import { noStore } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMemberRead, confirmMemberRead } from "@/lib/api/master-request";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import { toDaybookType } from "@/lib/mappers/daybook";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ROUTE = "/api/daybook/form-context";

/** The active entry types, in order, for the entry form. */
export async function GET(request: Request) {
  if (!hasSameOriginRead(request)) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMemberRead(request);
  if (authorization.error) return noStore(authorization.error);

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_daybook_form_context");
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "formContext")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const rows = (data ?? []) as { type_key: string; type_label: string }[];
  if (!Array.isArray(rows)) {
    return logDatabaseFailure(noStore(daybookUnavailableError("formContext")), {
      error: { message: "get_daybook_form_context returned no list" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const refusal = await confirmMemberRead(authorization.session.userId);
  if (refusal) return noStore(refusal);

  return noStore(createSuccessResponse(rows.map(toDaybookType)));
}
