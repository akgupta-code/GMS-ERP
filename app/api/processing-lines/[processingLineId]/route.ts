import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { processingLineSchema } from "@/lib/validations/processing-line";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 65_536;

interface ProcessingLineRouteContext {
  params: Promise<{ processingLineId: string }>;
}

interface SaveResult {
  processing_line_id: string | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage:
    "This record is used by factory entries or transport rates and cannot be deleted.",
  duplicateMessage: "A record with this name already exists.",
  identityMessage:
    "This record is in use. Keep its name, identity, and units unchanged; rates can still be updated.",
  notFoundMessage: "Processing line not found.",
  noun: "processing line",
  unavailableMessage: "Processing line could not be saved.",
};

const deleteErrorSpec: MasterErrorSpec = {
  ...errorSpec,
  unavailableMessage: "Processing line could not be deleted.",
};

export async function PATCH(request: Request, { params }: ProcessingLineRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { processingLineId } = await params;
  if (!z.uuid().safeParse(processingLineId).success) {
    return createErrorResponse("NOT_FOUND", "Processing line not found.", 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Processing line request is too large.", 413);
  const parsed = processingLineSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid processing line."
    );
  }
  if (parsed.data.expectedVersion === null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected processing line version is required."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: saved, error: saveError } = await supabase.rpc("save_processing_line", {
    p_expected_version: parsed.data.expectedVersion,
    p_name: parsed.data.name,
    p_processing_line_id: processingLineId,
  });
  if (saveError) {
    return logDatabaseFailure(
      masterRpcError(saveError.code, saveError.message, errorSpec, "save"),
      {
        error: saveError,
        method: request.method,
        route: "/api/processing-lines/[processingLineId]",
        userId: authorization.session.userId,
      }
    );
  }

  const [result] = (saved ?? []) as SaveResult[];
  if (!result?.processing_line_id) {
    logDatabaseError({
      error: { message: "save_processing_line returned no usable row" },
      method: request.method,
      route: "/api/processing-lines/[processingLineId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Processing line could not be saved.", 500);
  }
  return createSuccessResponse(result.processing_line_id);
}

export async function DELETE(request: Request, { params }: ProcessingLineRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { processingLineId } = await params;
  if (!z.uuid().safeParse(processingLineId).success) {
    return createErrorResponse("NOT_FOUND", "Processing line not found.", 404);
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected processing line version is required."
    );
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected processing line version is required."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_processing_line", {
    p_expected_version: version.data,
    p_processing_line_id: processingLineId,
  });
  if (deleteError) {
    return logDatabaseFailure(
      masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete"),
      {
        error: deleteError,
        method: request.method,
        route: "/api/processing-lines/[processingLineId]",
        userId: authorization.session.userId,
      }
    );
  }

  return createSuccessResponse(null);
}
