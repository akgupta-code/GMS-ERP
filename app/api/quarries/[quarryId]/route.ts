import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { quarrySchema } from "@/lib/validations/quarry";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 65_536;

interface QuarryRouteContext {
  params: Promise<{ quarryId: string }>;
}

interface SaveResult {
  quarry_id: string | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This quarry is in use and its identity cannot be changed.",
  duplicateMessage: "That quarry name, block prefix or colour name is already in use.",
  identityMessage: "This quarry is in use and its identity cannot be changed.",
  messageOverrides: {
    "22023": "Check the quarry details and colours.",
    "23503": "A referenced colour cannot be removed.",
  },
  notFoundMessage: "Quarry not found.",
  noun: "quarry",
  unavailableMessage: "Quarry could not be saved.",
};

export async function PATCH(request: Request, { params }: QuarryRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { quarryId } = await params;
  if (!z.uuid().safeParse(quarryId).success) {
    return createErrorResponse("NOT_FOUND", "Quarry not found.", 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge) return createErrorResponse("VALIDATION_ERROR", "Quarry request is too large.", 413);
  const parsed = quarrySchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid quarry."
    );
  }
  if (parsed.data.expectedVersion === null) {
    return createErrorResponse("VALIDATION_ERROR", "An expected quarry version is required.");
  }

  const supabase = await createServerSupabaseClient();
  const { data: saved, error: saveError } = await supabase.rpc("save_quarry", {
    p_abbreviation: parsed.data.abbreviation,
    p_colours: parsed.data.colours,
    p_expected_version: parsed.data.expectedVersion,
    p_name: parsed.data.name,
    p_opening_block_number: parsed.data.openingBlockNumber,
    // Ignored by the database since the year left block codes; kept until the column is dropped.
    p_opening_block_year: null,
    p_quarry_id: quarryId,
  });

  if (saveError) {
    return logDatabaseFailure(
      masterRpcError(saveError.code, saveError.message, errorSpec, "save"),
      {
        error: saveError,
        method: request.method,
        route: "/api/quarries/[quarryId]",
        userId: authorization.session.userId,
      }
    );
  }

  const [result] = (saved ?? []) as SaveResult[];
  if (!result?.quarry_id) {
    logDatabaseError({
      error: { message: "save_quarry returned no usable row" },
      method: request.method,
      route: "/api/quarries/[quarryId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Quarry could not be saved.", 500);
  }
  return createSuccessResponse(result.quarry_id);
}

export async function DELETE(request: Request, { params }: QuarryRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { quarryId } = await params;
  if (!z.uuid().safeParse(quarryId).success) {
    return createErrorResponse("NOT_FOUND", "Quarry not found.", 404);
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return createErrorResponse("VALIDATION_ERROR", "An expected quarry version is required.");
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return createErrorResponse("VALIDATION_ERROR", "An expected quarry version is required.");
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_quarry", {
    p_expected_version: version.data,
    p_quarry_id: quarryId,
  });

  if (deleteError) {
    return logDatabaseFailure(
      masterRpcError(deleteError.code, deleteError.message, errorSpec, "delete"),
      {
        error: deleteError,
        method: request.method,
        route: "/api/quarries/[quarryId]",
        userId: authorization.session.userId,
      }
    );
  }

  return createSuccessResponse(null);
}
