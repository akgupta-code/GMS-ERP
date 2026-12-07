import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeAdmin } from "@/lib/auth/require-admin";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { purchaseEditFromRow, purchaseUpdateToPayload } from "@/lib/mappers/purchase";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { purchaseUpdateSchema } from "@/lib/validations/purchase-input";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 1_048_576;

interface PurchaseRouteContext {
  params: Promise<{ purchaseId: string }>;
}

const deleteErrorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This purchase is used by factory entries and cannot be deleted.",
  duplicateMessage: "A purchase with this reference already exists.",
  identityMessage: "This purchase is in use and cannot be changed.",
  notFoundMessage: "Purchase not found.",
  noun: "purchase",
  unavailableMessage: "Purchase could not be deleted.",
};

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function mapUpdateError(code: string, message: string | undefined) {
  if (code === "42501")
    return createErrorResponse("FORBIDDEN", "Not authorized to edit this purchase.", 403);
  if (code === "P0002") return createErrorResponse("NOT_FOUND", "Purchase not found.", 404);
  if (code === "PT409")
    return createErrorResponse(
      "CONFLICT",
      "This purchase changed elsewhere. Reload it before saving.",
      409
    );
  if (code === "PT423")
    return createErrorResponse("CONFLICT", message || "This block cannot be changed.", 409);
  if (
    code === "22023" ||
    code === "22003" ||
    code === "22007" ||
    code === "22008" ||
    code === "22P02" ||
    code === "23514" ||
    code === "23503"
  ) {
    return createErrorResponse("VALIDATION_ERROR", message || "Invalid purchase data.");
  }
  return createErrorResponse("DATABASE_ERROR", "Purchase could not be saved.", 500);
}

export async function PATCH(request: Request, { params }: PurchaseRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeAdmin();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { purchaseId } = await params;
  if (!z.uuid().safeParse(purchaseId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Purchase not found.", 404));
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Purchase request is too large.", 413));
  const parsed = purchaseUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid purchase."
      )
    );
  const input = parsed.data;

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("update_purchase", {
    p_expected_version: input.expectedVersion,
    p_payload: purchaseUpdateToPayload(input),
    p_purchase_id: purchaseId,
  });
  if (error) {
    return logDatabaseFailure(noStore(mapUpdateError(error.code, error.message)), {
      error,
      method: request.method,
      route: "/api/purchases/[purchaseId]",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.purchase_id).success &&
      Number.isSafeInteger(result.purchase_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "update_purchase returned no usable row" },
      method: request.method,
      route: "/api/purchases/[purchaseId]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Purchase could not be saved.", 500));
  }
  return noStore(
    createSuccessResponse({
      purchaseId: result.purchase_id,
      purchaseNumber: result.purchase_number,
      version: result.version,
    })
  );
}

/** Administrator only: one purchase with every block, for the whole-purchase edit form. */
export async function GET(request: Request, { params }: PurchaseRouteContext) {
  const authorization = await authorizeAdmin();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { purchaseId } = await params;
  if (!z.uuid().safeParse(purchaseId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Purchase not found.", 404));
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_purchase_edit", { p_purchase_id: purchaseId });
  if (error) {
    const failure =
      error.code === "42501"
        ? createErrorResponse("FORBIDDEN", "Administrator access is required.", 403)
        : createErrorResponse("DATABASE_ERROR", "Purchase could not be loaded.", 500);
    return logDatabaseFailure(noStore(failure), {
      error,
      method: request.method,
      route: "/api/purchases/[purchaseId]",
      userId: authorization.session.userId,
    });
  }
  // The RPC returns null for an unknown purchase rather than raising.
  if (data === null) return noStore(createErrorResponse("NOT_FOUND", "Purchase not found.", 404));

  const purchase = purchaseEditFromRow(data);
  if (!purchase) {
    logDatabaseError({
      error: { message: "get_purchase_edit returned no usable body" },
      method: request.method,
      route: "/api/purchases/[purchaseId]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Purchase could not be loaded.", 500));
  }
  return noStore(createSuccessResponse(purchase));
}

/** Administrator only; `delete_purchase` runs the same guard and leaf test as the table's flag. */
export async function DELETE(request: Request, { params }: PurchaseRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { purchaseId } = await params;
  if (!z.uuid().safeParse(purchaseId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Purchase not found.", 404));
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected purchase version is required.")
    );
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected purchase version is required.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_purchase", {
    p_expected_version: version.data,
    p_purchase_id: purchaseId,
  });
  if (deleteError) {
    return logDatabaseFailure(
      noStore(masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete")),
      {
        error: deleteError,
        method: request.method,
        route: "/api/purchases/[purchaseId]",
        userId: authorization.session.userId,
      }
    );
  }

  return noStore(createSuccessResponse(null));
}
