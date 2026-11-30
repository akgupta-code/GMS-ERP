import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { type ConsumableRow, mapConsumable } from "@/lib/mappers/consumable";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { consumableSchema } from "@/lib/validations/consumable";

const MAX_BODY_BYTES = 65_536;

interface SaveResult {
  consumable_id: string | null;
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

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_consumables");
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/consumables",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Consumables could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  // A consumable is in use while any processing entry line references it; its name, type and
  // unit are then locked, it cannot be deleted, and its rate stays editable.
  const consumables = ((data ?? []) as ConsumableRow[]).map((row) => mapConsumable(row));

  const response = createSuccessResponse(consumables);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Consumable request is too large.", 413);
  const parsed = consumableSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid consumable."
    );
  }
  if (parsed.data.expectedVersion !== null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New consumables cannot include an existing version."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_consumable", {
    p_consumable_id: null,
    p_expected_version: null,
    p_name: parsed.data.name,
    p_rate: parsed.data.rate,
    p_type: parsed.data.type,
    p_unit: parsed.data.unit,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/consumables",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.consumable_id) {
    logDatabaseError({
      error: { message: "save_consumable returned no usable row" },
      method: request.method,
      route: "/api/consumables",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Consumable could not be saved.", 500);
  }
  return createSuccessResponse(result.consumable_id, 201);
}
