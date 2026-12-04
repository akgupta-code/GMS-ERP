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
import { daybookEntryIdSchema, daybookVersionBodySchema } from "@/lib/validations/daybook";
import type { DaybookVersioned } from "@/types/daybook";

interface DaybookReopenRouteContext {
  params: Promise<{ entryId: string }>;
}

const ROUTE = "/api/daybook/[entryId]/reopen";
const MAX_BODY_BYTES = 4096;

/** Returns a done entry to the pending feed. Its done date is cleared. */
export async function POST(request: Request, { params }: DaybookReopenRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { entryId } = await params;
  if (!daybookEntryIdSchema.safeParse(entryId).success) return noStore(daybookNotFoundError());

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Reopen request is too large.", 413));
  const parsed = daybookVersionBodySchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request.")
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("reopen_daybook_entry", {
    p_entry_id: entryId,
    p_expected_version: parsed.data.version,
  });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "reopen")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  if (typeof data !== "number") {
    return logDatabaseFailure(noStore(daybookUnavailableError("reopen")), {
      error: { message: "reopen_daybook_entry returned no version" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  const result: DaybookVersioned = { version: data };
  return noStore(createSuccessResponse(result));
}
