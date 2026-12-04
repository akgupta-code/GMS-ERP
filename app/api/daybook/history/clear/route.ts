import { daybookRpcError, daybookUnavailableError } from "@/lib/api/daybook-errors";
import { noStore } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { DaybookHistoryCleared } from "@/types/daybook";

const ROUTE = "/api/daybook/history/clear";

/**
 * Deletes every done entry now, with its photos, instead of waiting for the retention window. Pending
 * entries are never touched. The answer is the number of entries deleted. Administrator only.
 */
export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("clear_daybook_history");
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "clearHistory")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  if (typeof data !== "number") {
    return logDatabaseFailure(noStore(daybookUnavailableError("clearHistory")), {
      error: { message: "clear_daybook_history returned no count" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  const result: DaybookHistoryCleared = { cleared: data };
  return noStore(createSuccessResponse(result));
}
