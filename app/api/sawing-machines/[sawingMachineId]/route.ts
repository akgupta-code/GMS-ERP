import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sawingMachineEditSchema } from "@/lib/validations/sawing-machine";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 65_536;

interface SawingMachineRouteContext {
  params: Promise<{ sawingMachineId: string }>;
}

interface SaveResult {
  sawing_machine_id: string | null;
  version: number | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage:
    "This record is used by factory entries or transport rates and cannot be deleted.",
  duplicateMessage: "A record with this name already exists.",
  identityMessage:
    "This record is in use. Keep its name, identity, and units unchanged; rates can still be updated.",
  notFoundMessage: "Sawing machine not found.",
  noun: "sawing machine",
  unavailableMessage: "Sawing machine could not be saved.",
};

const deleteErrorSpec: MasterErrorSpec = {
  ...errorSpec,
  unavailableMessage: "Sawing machine could not be deleted.",
};

export async function PATCH(request: Request, { params }: SawingMachineRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { sawingMachineId } = await params;
  if (!z.uuid().safeParse(sawingMachineId).success) {
    return createErrorResponse("NOT_FOUND", "Sawing machine not found.", 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Sawing machine request is too large.", 413);
  const parsed = sawingMachineEditSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid sawing machine."
    );
  }
  if (parsed.data.expectedVersion === null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected sawing machine version is required."
    );
  }

  // An omitted rate is sent as null: the save then leaves the rate rows as they are.
  const supabase = await createServerSupabaseClient();
  const { data: saved, error: saveError } = await supabase.rpc("save_sawing_machine", {
    p_area: parsed.data.area ?? null,
    p_expected_version: parsed.data.expectedVersion,
    p_name: parsed.data.name,
    p_sawing_machine_id: sawingMachineId,
  });
  if (saveError) {
    return logDatabaseFailure(
      masterRpcError(saveError.code, saveError.message, errorSpec, "save"),
      {
        error: saveError,
        method: request.method,
        route: "/api/sawing-machines/[sawingMachineId]",
        userId: authorization.session.userId,
      }
    );
  }

  const [result] = (saved ?? []) as SaveResult[];
  if (!result?.sawing_machine_id || result.version === null) {
    logDatabaseError({
      error: { message: "save_sawing_machine returned no usable row" },
      method: request.method,
      route: "/api/sawing-machines/[sawingMachineId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Sawing machine could not be saved.", 500);
  }
  return createSuccessResponse({ id: result.sawing_machine_id, version: result.version });
}

export async function DELETE(request: Request, { params }: SawingMachineRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { sawingMachineId } = await params;
  if (!z.uuid().safeParse(sawingMachineId).success) {
    return createErrorResponse("NOT_FOUND", "Sawing machine not found.", 404);
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected sawing machine version is required."
    );
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected sawing machine version is required."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_sawing_machine", {
    p_expected_version: version.data,
    p_sawing_machine_id: sawingMachineId,
  });
  if (deleteError) {
    return logDatabaseFailure(
      masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete"),
      {
        error: deleteError,
        method: request.method,
        route: "/api/sawing-machines/[sawingMachineId]",
        userId: authorization.session.userId,
      }
    );
  }

  return createSuccessResponse(null);
}
