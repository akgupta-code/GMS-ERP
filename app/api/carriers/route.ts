import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { emptyCarrierUsage, mapCarrier } from "@/lib/mappers/carrier";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { carrierSchema } from "@/lib/validations/carrier";

const MAX_BODY_BYTES = 65_536;

interface CarrierUsageRow {
  carrier_id: string;
}

interface SaveResult {
  carrier_id: string | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This carrier is in use and its identity cannot be changed.",
  duplicateMessage: "A record with this name already exists.",
  identityMessage: "This carrier is in use and its identity cannot be changed.",
  notFoundMessage: "Carrier not found.",
  noun: "carrier",
  unavailableMessage: "Carrier could not be saved.",
  validationMessage: "Check the carrier details.",
};

// A new carrier has no stored row, so an identity lock, stale version, missing record or
// broken reference stays an unexpected failure rather than a conflict or 404.
const createErrorSpec: MasterErrorSpec = {
  ...errorSpec,
  unexpectedCodes: ["PT423", "PT409", "P0002", "23503"],
};

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  const [carriersResult, usageResult] = await Promise.all([
    supabase.from("carriers").select("id,name,version,created_at").order("created_at").order("id"),
    supabase.rpc("list_carrier_usage"),
  ]);

  if (carriersResult.error || usageResult.error) {
    logDatabaseError({
      error: carriersResult.error ?? usageResult.error,
      method: request.method,
      route: "/api/carriers",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Carriers could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const used = new Set(
    ((usageResult.data ?? []) as CarrierUsageRow[]).map((row) => row.carrier_id)
  );

  const response = createSuccessResponse(
    carriersResult.data.map((row) =>
      mapCarrier(row, used.has(row.id) ? { used: true } : emptyCarrierUsage())
    )
  );
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Carrier request is too large.", 413);
  const parsed = carrierSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid carrier."
    );
  }
  if (parsed.data.expectedVersion !== null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New carriers cannot include an existing version."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_carrier", {
    p_carrier_id: null,
    p_expected_version: null,
    p_name: parsed.data.name,
  });

  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, createErrorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/carriers",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.carrier_id) {
    logDatabaseError({
      error: { message: "save_carrier returned no usable row" },
      method: request.method,
      route: "/api/carriers",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Carrier could not be saved.", 500);
  }
  return createSuccessResponse(result.carrier_id, 201);
}
