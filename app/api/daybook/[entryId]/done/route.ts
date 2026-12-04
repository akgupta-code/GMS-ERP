import {
  daybookNotFoundError,
  daybookRpcError,
  daybookUnavailableError,
} from "@/lib/api/daybook-errors";
import { noStore } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { daybookDoneSchema, daybookEntryIdSchema } from "@/lib/validations/daybook";
import type { DaybookVersioned } from "@/types/daybook";

interface DaybookDoneRouteContext {
  params: Promise<{ entryId: string }>;
}

const ROUTE = "/api/daybook/[entryId]/done";
const MAX_BODY_BYTES = 4096;

/**
 * Marks a pending entry done, so it leaves the feed for everyone. When this administrator viewed an
 * entry that has changed since, the answer is `CHANGED_AFTER_VIEW` (409) until the request sends the
 * current `acknowledgedRevision`.
 */
export async function POST(request: Request, { params }: DaybookDoneRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { entryId } = await params;
  if (!daybookEntryIdSchema.safeParse(entryId).success) return noStore(daybookNotFoundError());

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Done request is too large.", 413));
  const parsed = daybookDoneSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request.")
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("mark_daybook_entry_done", {
    p_acknowledged_revision: parsed.data.acknowledgedRevision,
    p_entry_id: entryId,
    p_expected_version: parsed.data.version,
  });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "done")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  if (typeof data !== "number") {
    return logDatabaseFailure(noStore(daybookUnavailableError("done")), {
      error: { message: "mark_daybook_entry_done returned no version" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  const result: DaybookVersioned = { version: data };
  return noStore(createSuccessResponse(result));
}
