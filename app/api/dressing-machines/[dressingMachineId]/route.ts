import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { dressingMachineEditSchema } from "@/lib/validations/dressing-machine";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 65_536;

interface DressingMachineRouteContext {
  params: Promise<{ dressingMachineId: string }>;
}

interface SaveResult {
  dressing_machine_id: string | null;
  version: number | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage:
    "This record is used by factory entries or transport rates and cannot be deleted.",
  duplicateMessage: "A record with this name already exists.",
  identityMessage:
    "This record is in use. Keep its name, identity, and units unchanged; rates can still be updated.",
  notFoundMessage: "Dressing machine not found.",
  noun: "dressing machine",
  unavailableMessage: "Dressing machine could not be saved.",
};

const deleteErrorSpec: MasterErrorSpec = {
  ...errorSpec,
  unavailableMessage: "Dressing machine could not be deleted.",
};

export async function PATCH(request: Request, { params }: DressingMachineRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { dressingMachineId } = await params;
  if (!z.uuid().safeParse(dressingMachineId).success) {
    return createErrorResponse("NOT_FOUND", "Dressing machine not found.", 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Dressing machine request is too large.", 413);
  const parsed = dressingMachineEditSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid dressing machine."
    );
  }
  if (parsed.data.expectedVersion === null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected dressing machine version is required."
    );
  }

  // An omitted rate is sent as null: the save then leaves the rate rows as they are.
  const supabase = await createServerSupabaseClient();
  const { data: saved, error: saveError } = await supabase.rpc("save_dressing_machine", {
    p_dressing_machine_id: dressingMachineId,
    p_expected_version: parsed.data.expectedVersion,
    p_name: parsed.data.name,
    p_rate: parsed.data.rate ?? null,
  });
  if (saveError) {
    return logDatabaseFailure(
      masterRpcError(saveError.code, saveError.message, errorSpec, "save"),
      {
        error: saveError,
        method: request.method,
        route: "/api/dressing-machines/[dressingMachineId]",
        userId: authorization.session.userId,
      }
    );
  }

  const [result] = (saved ?? []) as SaveResult[];
  if (!result?.dressing_machine_id || result.version === null) {
    logDatabaseError({
      error: { message: "save_dressing_machine returned no usable row" },
      method: request.method,
      route: "/api/dressing-machines/[dressingMachineId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Dressing machine could not be saved.", 500);
  }
  return createSuccessResponse({ id: result.dressing_machine_id, version: result.version });
}

export async function DELETE(request: Request, { params }: DressingMachineRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { dressingMachineId } = await params;
  if (!z.uuid().safeParse(dressingMachineId).success) {
    return createErrorResponse("NOT_FOUND", "Dressing machine not found.", 404);
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected dressing machine version is required."
    );
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "An expected dressing machine version is required."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_dressing_machine", {
    p_dressing_machine_id: dressingMachineId,
    p_expected_version: version.data,
  });
  if (deleteError) {
    return logDatabaseFailure(
      masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete"),
      {
        error: deleteError,
        method: request.method,
        route: "/api/dressing-machines/[dressingMachineId]",
        userId: authorization.session.userId,
      }
    );
  }

  return createSuccessResponse(null);
}
