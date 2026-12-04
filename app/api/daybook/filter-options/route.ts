import { daybookRpcError, daybookUnavailableError } from "@/lib/api/daybook-errors";
import { noStore } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMemberRead, confirmMemberRead } from "@/lib/api/master-request";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import { type DaybookFilterOptionRow, toDaybookFilterOptions } from "@/lib/mappers/daybook";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { DaybookFilterOptions } from "@/types/daybook";

const ROUTE = "/api/daybook/filter-options";

/**
 * The feed and History filter choices: the active types, the authors of pending entries and, for an
 * administrator, the authors of done entries.
 */
export async function GET(request: Request) {
  if (!hasSameOriginRead(request)) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMemberRead(request);
  if (authorization.error) return noStore(authorization.error);

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("daybook_filter_options");
  if (error) {
    return logDatabaseFailure(
      noStore(daybookRpcError(error.code, error.message, "filterOptions")),
      {
        error,
        method: request.method,
        route: ROUTE,
        userId: authorization.session.userId,
      }
    );
  }

  const options = Array.isArray(data)
    ? toDaybookFilterOptions(data as DaybookFilterOptionRow[])
    : null;
  if (options === null) {
    return logDatabaseFailure(noStore(daybookUnavailableError("filterOptions")), {
      error: { message: "daybook_filter_options returned no usable rows" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const refusal = await confirmMemberRead(authorization.session.userId);
  if (refusal) return noStore(refusal);

  const result: DaybookFilterOptions = options;
  return noStore(createSuccessResponse(result));
}
