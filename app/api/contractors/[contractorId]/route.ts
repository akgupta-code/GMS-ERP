import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { contractorSchema } from "@/lib/validations/contractor";

const MAX_BODY_BYTES = 65_536;

interface ContractorRouteContext {
  params: Promise<{ contractorId: string }>;
}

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

export async function PATCH(request: Request, { params }: ContractorRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { contractorId } = await params;
  if (!z.uuid().safeParse(contractorId).success) {
    return createErrorResponse("NOT_FOUND", "Contractor not found.", 404);
  }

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
  if (parsed.data.expectedVersion === null) {
    return createErrorResponse("VALIDATION_ERROR", "An expected contractor version is required.");
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_contractor", {
    p_contractor_id: contractorId,
    p_expected_active_id: null,
    p_expected_version: parsed.data.expectedVersion,
    p_name: parsed.data.name,
    p_rates: parsed.data.rates,
    p_start_date: parsed.data.startDate,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/contractors/[contractorId]",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.contractor_id) {
    logDatabaseError({
      error: { message: "save_contractor returned no usable row" },
      method: request.method,
      route: "/api/contractors/[contractorId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Contractor could not be saved.", 500);
  }
  return createSuccessResponse(result.contractor_id);
}
