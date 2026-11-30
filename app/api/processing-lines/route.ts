import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { mapProcessingLine, type ProcessingLineRow } from "@/lib/mappers/processing-line";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { processingLineSchema } from "@/lib/validations/processing-line";

const MAX_BODY_BYTES = 65_536;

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

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_processing_lines");
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/processing-lines",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Processing lines could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  // A line is in use while any processing entry references it; its name is then locked and
  // it cannot be deleted.
  const lines = ((data ?? []) as ProcessingLineRow[]).map((row) => mapProcessingLine(row));

  const response = createSuccessResponse(lines);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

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
  if (parsed.data.expectedVersion !== null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New processing lines cannot include an existing version."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_processing_line", {
    p_expected_version: null,
    p_name: parsed.data.name,
    p_processing_line_id: null,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/processing-lines",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.processing_line_id) {
    logDatabaseError({
      error: { message: "save_processing_line returned no usable row" },
      method: request.method,
      route: "/api/processing-lines",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Processing line could not be saved.", 500);
  }
  return createSuccessResponse(result.processing_line_id, 201);
}
