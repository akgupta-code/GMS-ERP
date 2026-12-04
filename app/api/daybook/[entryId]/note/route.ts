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
import { daybookEntryIdSchema, daybookNoteSchema } from "@/lib/validations/daybook";
import type { DaybookVersioned } from "@/types/daybook";

interface DaybookNoteRouteContext {
  params: Promise<{ entryId: string }>;
}

const ROUTE = "/api/daybook/[entryId]/note";
const MAX_BODY_BYTES = 16_384;

/** Writes the administrator's accounting note. It is not content: no change alert is raised. */
export async function PUT(request: Request, { params }: DaybookNoteRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { entryId } = await params;
  if (!daybookEntryIdSchema.safeParse(entryId).success) return noStore(daybookNotFoundError());

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Note request is too large.", 413));
  const parsed = daybookNoteSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid note.")
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("set_daybook_accounting_note", {
    p_entry_id: entryId,
    p_expected_version: parsed.data.version,
    p_note: parsed.data.note,
  });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "note")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  if (typeof data !== "number") {
    return logDatabaseFailure(noStore(daybookUnavailableError("note")), {
      error: { message: "set_daybook_accounting_note returned no version" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  const result: DaybookVersioned = { version: data };
  return noStore(createSuccessResponse(result));
}
