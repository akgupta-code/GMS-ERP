import { z } from "zod";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { versionSchema } from "@/lib/validations/version";

interface ScrapRouteContext {
  params: Promise<{ scrapId: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

const deleteErrorSpec: MasterErrorSpec = {
  deleteInUseMessage: "Only the latest scrap entry can be deleted.",
  duplicateMessage: "A scrap entry with this reference already exists.",
  identityMessage: "This scrap entry cannot be changed.",
  notFoundMessage: "Scrap entry not found.",
  noun: "scrap",
  unavailableMessage: "Scrap entry could not be deleted.",
};

/**
 * Administrator only. `delete_scrap` runs the same guard and leaf test as the history table's flag. The
 * `number` query is the scrap number the caller saw; the RPC refuses it when a newer entry has since been
 * recorded.
 */
export async function DELETE(request: Request, { params }: ScrapRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { scrapId } = await params;
  if (!z.uuid().safeParse(scrapId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Scrap entry not found.", 404));
  }

  const search = new URL(request.url).searchParams;
  const numbers = search.getAll("number");
  if ([...search.keys()].some((key) => key !== "number") || numbers.length !== 1) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected scrap number is required.")
    );
  }
  const number = versionSchema.safeParse(numbers[0]);
  if (!number.success) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected scrap number is required.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_scrap", {
    p_expected_number: number.data,
    p_scrap_id: scrapId,
  });
  if (deleteError) {
    return logDatabaseFailure(
      noStore(masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete")),
      {
        error: deleteError,
        method: request.method,
        route: "/api/scrap/[scrapId]",
        userId: authorization.session.userId,
      }
    );
  }

  return noStore(createSuccessResponse(null));
}
