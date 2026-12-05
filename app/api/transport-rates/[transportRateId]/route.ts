import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { transportRateEditSchema } from "@/lib/validations/transport-rate";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 65_536;

interface TransportRateRouteContext {
  params: Promise<{ transportRateId: string }>;
}

interface SaveResult {
  transport_rate_id: string | null;
  version: number | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This transport rate is in use and its identity cannot be changed.",
  duplicateMessage: "This carrier and quarry already have a rate. Edit the existing rate.",
  identityMessage: "This transport rate is in use and its identity cannot be changed.",
  messageOverrides: { "23503": "Select an existing carrier and quarry." },
  notFoundMessage: "Transport rate not found.",
  noun: "transport rate",
  unavailableMessage: "Transport rate could not be saved.",
  validationMessage: "Check the transport rate details.",
};

export async function PATCH(request: Request, { params }: TransportRateRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { transportRateId } = await params;
  if (!z.uuid().safeParse(transportRateId).success) {
    return createErrorResponse("NOT_FOUND", "Transport rate not found.", 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Transport rate request is too large.", 413);
  const parsed = transportRateEditSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid transport rate."
    );
  }
  if (parsed.data.expectedVersion === null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected transport rate version is required."
    );
  }

  // An omitted rate is sent as null: the save then leaves the rate rows as they are.
  const supabase = await createServerSupabaseClient();
  const { data: saved, error: saveError } = await supabase.rpc("save_transport_rate", {
    p_carrier_id: parsed.data.carrierId,
    p_expected_version: parsed.data.expectedVersion,
    p_quarry_id: parsed.data.quarryId,
    p_rate: parsed.data.rate ?? null,
    p_transport_rate_id: transportRateId,
  });

  if (saveError) {
    return logDatabaseFailure(
      masterRpcError(saveError.code, saveError.message, errorSpec, "save"),
      {
        error: saveError,
        method: request.method,
        route: "/api/transport-rates/[transportRateId]",
        userId: authorization.session.userId,
      }
    );
  }

  const [result] = (saved ?? []) as SaveResult[];
  if (!result?.transport_rate_id || result.version === null) {
    logDatabaseError({
      error: { message: "save_transport_rate returned no usable row" },
      method: request.method,
      route: "/api/transport-rates/[transportRateId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Transport rate could not be saved.", 500);
  }
  return createSuccessResponse({ id: result.transport_rate_id, version: result.version });
}

export async function DELETE(request: Request, { params }: TransportRateRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { transportRateId } = await params;
  if (!z.uuid().safeParse(transportRateId).success) {
    return createErrorResponse("NOT_FOUND", "Transport rate not found.", 404);
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected transport rate version is required."
    );
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected transport rate version is required."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_transport_rate", {
    p_expected_version: version.data,
    p_transport_rate_id: transportRateId,
  });

  if (deleteError) {
    return logDatabaseFailure(
      masterRpcError(deleteError.code, deleteError.message, errorSpec, "delete"),
      {
        error: deleteError,
        method: request.method,
        route: "/api/transport-rates/[transportRateId]",
        userId: authorization.session.userId,
      }
    );
  }

  return createSuccessResponse(null);
}
