import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { lotRpcError } from "@/lib/api/lot-errors";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { removeLotImageObjects } from "@/lib/lot-images/storage";
import { lotCode, lotToPayload } from "@/lib/mappers/lot";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { lotUpdateSchema } from "@/lib/validations/lot-input";
import { versionSchema } from "@/lib/validations/version";

interface LotRouteContext {
  params: Promise<{ lotId: string }>;
}

// A lot write carries up to five 400,000-character data URLs, so the cap is 4 MiB.
const MAX_BODY_BYTES = 4_194_304;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(request: Request, { params }: LotRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Any active member may edit a lot; the database preserves an
  // employee's stored quote.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { lotId } = await params;
  if (!z.uuid().safeParse(lotId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Lot not found.", 404));
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Lot request is too large.", 413));
  const parsed = lotUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid lot.")
    );

  const supabase = await createServerSupabaseClient();

  // The objects the lot holds before the write. Only the ones the saved set drops are removed, and
  // only after the write succeeds, so a stale or refused edit deletes nothing.
  const { data: storedBefore, error: storedError } = await supabase.rpc("list_lot_image_paths", {
    p_lot_id: lotId,
  });
  if (storedError || storedBefore === null) {
    logDatabaseError({
      error: storedError ?? { message: "list_lot_image_paths returned no data" },
      method: request.method,
      route: "/api/lots/[lotId]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Lot could not be saved.", 500));
  }

  const { data, error } = await supabase.rpc("update_lot", {
    p_expected_version: parsed.data.expectedVersion,
    p_lot_id: lotId,
    p_payload: lotToPayload(parsed.data),
  });
  if (error) {
    return logDatabaseFailure(noStore(lotRpcError(error.code, error.message, "update")), {
      error,
      method: request.method,
      route: "/api/lots/[lotId]",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.lot_id).success &&
      Number.isSafeInteger(result.lot_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "update_lot returned no usable row" },
      method: request.method,
      route: "/api/lots/[lotId]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Lot could not be saved.", 500));
  }

  const keptPaths = new Set(
    parsed.data.images.flatMap((image) =>
      image.storagePath === undefined ? [] : [image.storagePath]
    )
  );
  const droppedPaths = (storedBefore as string[]).filter((path) => !keptPaths.has(path));
  const removal = await removeLotImageObjects(droppedPaths);
  if (removal) {
    logDatabaseError({
      error: removal,
      method: request.method,
      route: "/api/lots/[lotId]",
      userId: authorization.session.userId,
    });
  }
  return noStore(
    createSuccessResponse({
      lotCode: lotCode(result.lot_number),
      lotId: result.lot_id,
      lotNumber: result.lot_number,
      version: result.version,
    })
  );
}

const deleteErrorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This lot is used by later factory records and cannot be deleted.",
  duplicateMessage: "A lot with this reference already exists.",
  identityMessage: "This lot is in use and cannot be changed.",
  notFoundMessage: "Lot not found.",
  noun: "lot",
  unavailableMessage: "Lot could not be deleted.",
};

/** Administrator only; `delete_lot` runs the same guard and leaf test as the table's flag. */
export async function DELETE(request: Request, { params }: LotRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { lotId } = await params;
  if (!z.uuid().safeParse(lotId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Lot not found.", 404));
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "An expected lot version is required."));
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "An expected lot version is required."));
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_lot", {
    p_expected_version: version.data,
    p_lot_id: lotId,
  });
  if (deleteError) {
    return logDatabaseFailure(
      noStore(masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete")),
      {
        error: deleteError,
        method: request.method,
        route: "/api/lots/[lotId]",
        userId: authorization.session.userId,
      }
    );
  }

  return noStore(createSuccessResponse(null));
}
