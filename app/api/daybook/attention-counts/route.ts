import { daybookRpcError, daybookUnavailableError } from "@/lib/api/daybook-errors";
import { noStore } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import { type DaybookAttentionRow, toDaybookAttentionCounts } from "@/lib/mappers/daybook";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { DaybookAttentionCounts } from "@/types/daybook";

const ROUTE = "/api/daybook/attention-counts";

/** The pending entries each attention filter would show, for an administrator. */
export async function GET(request: Request) {
  if (!hasSameOriginRead(request)) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return noStore(authorization.error);

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("daybook_attention_counts");
  if (error) {
    return logDatabaseFailure(
      noStore(daybookRpcError(error.code, error.message, "attentionCounts")),
      {
        error,
        method: request.method,
        route: ROUTE,
        userId: authorization.session.userId,
      }
    );
  }

  const row = (data as DaybookAttentionRow[] | null)?.[0];
  const counts = row ? toDaybookAttentionCounts(row) : null;
  if (counts === null) {
    return logDatabaseFailure(noStore(daybookUnavailableError("attentionCounts")), {
      error: { message: "daybook_attention_counts returned no usable row" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const refusal = await confirmMasterRead(authorization.session.userId);
  if (refusal) return noStore(refusal);

  const result: DaybookAttentionCounts = counts;
  return noStore(createSuccessResponse(result));
}
