import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { type ContractorRow, mapContractorRows } from "@/lib/mappers/contractor";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { contractorSchema } from "@/lib/validations/contractor";
import type { Contractor } from "@/types/contractor";

const MAX_BODY_BYTES = 65_536;

interface SaveResult {
  contractor_id: string | null;
  version: number;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This contractor cannot be deleted.",
  duplicateMessage: "A contractor with this name already exists.",
  identityMessage:
    "This record is in use. Keep its name, identity, and units unchanged; rates can still be updated.",
  notFoundMessage: "Contractor not found.",
  noun: "contractor",
  unavailableMessage: "Contractor could not be saved.",
};

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  // Elapsed months are finalized before the
  // list read so rate locks and finalized captions are always current.
  const { error: finalizeError } = await supabase.rpc("finalize_contractor_months");
  if (finalizeError) {
    logDatabaseError({
      error: finalizeError,
      method: request.method,
      route: "/api/contractors",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Contractors could not be loaded.", 500);
  }

  const { data, error } = await supabase.rpc("list_contractors");
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/contractors",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Contractors could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  let contractors: Contractor[];
  try {
    contractors = mapContractorRows((data ?? []) as ContractorRow[]);
  } catch (mapperError) {
    logDatabaseError({
      context: { stage: "mapContractorRows" },
      error: mapperError,
      method: request.method,
      route: "/api/contractors",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Contractors could not be loaded.", 500);
  }

  const response = createSuccessResponse(contractors);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Contractor request is too large.", 413);
  const parsed = contractorSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid contractor."
    );
  }
  if (parsed.data.expectedVersion !== null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New contractors cannot include an existing version."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_contractor", {
    p_contractor_id: null,
    p_expected_active_id: parsed.data.expectedActiveContractorId,
    p_expected_version: null,
    p_name: parsed.data.name,
    p_rates: parsed.data.rates,
    p_start_date: parsed.data.startDate,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/contractors",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.contractor_id) {
    logDatabaseError({
      error: { message: "save_contractor returned no usable row" },
      method: request.method,
      route: "/api/contractors",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Contractor could not be saved.", 500);
  }
  return createSuccessResponse(result.contractor_id, 201);
}
