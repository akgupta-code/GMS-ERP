import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { carrierSchema } from "@/lib/validations/carrier";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 65_536;

interface CarrierRouteContext {
  params: Promise<{ carrierId: string }>;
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

export async function PATCH(request: Request, { params }: CarrierRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { carrierId } = await params;
  if (!z.uuid().safeParse(carrierId).success) {
    return createErrorResponse("NOT_FOUND", "Carrier not found.", 404);
  }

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
  if (parsed.data.expectedVersion === null) {
    return createErrorResponse("VALIDATION_ERROR", "An expected carrier version is required.");
  }

  const supabase = await createServerSupabaseClient();
  const { data: saved, error: saveError } = await supabase.rpc("save_carrier", {
    p_carrier_id: carrierId,
    p_expected_version: parsed.data.expectedVersion,
    p_name: parsed.data.name,
  });

  if (saveError) {
    return logDatabaseFailure(
      masterRpcError(saveError.code, saveError.message, errorSpec, "save"),
      {
        error: saveError,
        method: request.method,
        route: "/api/carriers/[carrierId]",
        userId: authorization.session.userId,
      }
    );
  }

  const [result] = (saved ?? []) as SaveResult[];
  if (!result?.carrier_id) {
    logDatabaseError({
      error: { message: "save_carrier returned no usable row" },
      method: request.method,
      route: "/api/carriers/[carrierId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Carrier could not be saved.", 500);
  }
  return createSuccessResponse(result.carrier_id);
}

export async function DELETE(request: Request, { params }: CarrierRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { carrierId } = await params;
  if (!z.uuid().safeParse(carrierId).success) {
    return createErrorResponse("NOT_FOUND", "Carrier not found.", 404);
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return createErrorResponse("VALIDATION_ERROR", "An expected carrier version is required.");
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return createErrorResponse("VALIDATION_ERROR", "An expected carrier version is required.");
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_carrier", {
    p_carrier_id: carrierId,
    p_expected_version: version.data,
  });

  if (deleteError) {
    return logDatabaseFailure(
      masterRpcError(deleteError.code, deleteError.message, errorSpec, "delete"),
      {
        error: deleteError,
        method: request.method,
        route: "/api/carriers/[carrierId]",
        userId: authorization.session.userId,
      }
    );
  }

  return createSuccessResponse(null);
}
