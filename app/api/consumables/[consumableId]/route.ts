import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { consumableEditSchema } from "@/lib/validations/consumable";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 65_536;

interface ConsumableRouteContext {
  params: Promise<{ consumableId: string }>;
}

interface SaveResult {
  consumable_id: string | null;
  version: number | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage:
    "This record is used by factory entries or transport rates and cannot be deleted.",
  duplicateMessage: "A record with this name already exists.",
  identityMessage:
    "This record is in use. Keep its name, identity, and units unchanged; rates can still be updated.",
  notFoundMessage: "Consumable not found.",
  noun: "consumable",
  unavailableMessage: "Consumable could not be saved.",
};

const deleteErrorSpec: MasterErrorSpec = {
  ...errorSpec,
  unavailableMessage: "Consumable could not be deleted.",
};

export async function PATCH(request: Request, { params }: ConsumableRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { consumableId } = await params;
  if (!z.uuid().safeParse(consumableId).success) {
    return createErrorResponse("NOT_FOUND", "Consumable not found.", 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Consumable request is too large.", 413);
  const parsed = consumableEditSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid consumable."
    );
  }
  if (parsed.data.expectedVersion === null) {
    return createErrorResponse("VALIDATION_ERROR", "An expected consumable version is required.");
  }

  // An omitted rate is sent as null: the save then leaves the rate rows as they are.
  const supabase = await createServerSupabaseClient();
  const { data: saved, error: saveError } = await supabase.rpc("save_consumable", {
    p_consumable_id: consumableId,
    p_expected_version: parsed.data.expectedVersion,
    p_name: parsed.data.name,
    p_rate: parsed.data.rate ?? null,
    p_type: parsed.data.type,
    p_unit: parsed.data.unit,
  });
  if (saveError) {
    return logDatabaseFailure(
      masterRpcError(saveError.code, saveError.message, errorSpec, "save"),
      {
        error: saveError,
        method: request.method,
        route: "/api/consumables/[consumableId]",
        userId: authorization.session.userId,
      }
    );
  }

  const [result] = (saved ?? []) as SaveResult[];
  if (!result?.consumable_id || result.version === null) {
    logDatabaseError({
      error: { message: "save_consumable returned no usable row" },
      method: request.method,
      route: "/api/consumables/[consumableId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Consumable could not be saved.", 500);
  }
  return createSuccessResponse({ id: result.consumable_id, version: result.version });
}

export async function DELETE(request: Request, { params }: ConsumableRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { consumableId } = await params;
  if (!z.uuid().safeParse(consumableId).success) {
    return createErrorResponse("NOT_FOUND", "Consumable not found.", 404);
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return createErrorResponse("VALIDATION_ERROR", "An expected consumable version is required.");
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return createErrorResponse("VALIDATION_ERROR", "An expected consumable version is required.");
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_consumable", {
    p_consumable_id: consumableId,
    p_expected_version: version.data,
  });
  if (deleteError) {
    return logDatabaseFailure(
      masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete"),
      {
        error: deleteError,
        method: request.method,
        route: "/api/consumables/[consumableId]",
        userId: authorization.session.userId,
      }
    );
  }

  return createSuccessResponse(null);
}
