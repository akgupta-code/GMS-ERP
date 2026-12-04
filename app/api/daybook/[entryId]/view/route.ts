import {
  daybookNotFoundError,
  daybookRpcError,
  daybookUnavailableError,
} from "@/lib/api/daybook-errors";
import { noStore } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { daybookEntryIdSchema } from "@/lib/validations/daybook";
import type { DaybookViewed } from "@/types/daybook";

interface DaybookViewRouteContext {
  params: Promise<{ entryId: string }>;
}

const ROUTE = "/api/daybook/[entryId]/view";

/**
 * Records that this administrator has seen the entry at its current content. A later content edit
 * is then flagged on the next view and on Done.
 */
export async function POST(request: Request, { params }: DaybookViewRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { entryId } = await params;
  if (!daybookEntryIdSchema.safeParse(entryId).success) return noStore(daybookNotFoundError());

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("record_daybook_view", { p_entry_id: entryId });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "view")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  if (typeof data !== "number") {
    return logDatabaseFailure(noStore(daybookUnavailableError("view")), {
      error: { message: "record_daybook_view returned no revision" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  const result: DaybookViewed = { contentRevision: data };
  return noStore(createSuccessResponse(result));
}
