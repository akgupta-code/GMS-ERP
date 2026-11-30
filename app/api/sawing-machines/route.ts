import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { mapSawingMachine, type SawingMachineRow } from "@/lib/mappers/sawing-machine";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sawingMachineSchema } from "@/lib/validations/sawing-machine";

const MAX_BODY_BYTES = 65_536;

interface SaveResult {
  sawing_machine_id: string | null;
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

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_sawing_machines");
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/sawing-machines",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Sawing machines could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  // A machine is in use while any sawing job references it; its name is then locked and
  // it cannot be deleted, while its rate stays editable.
  const machines = ((data ?? []) as SawingMachineRow[]).map((row) => mapSawingMachine(row));

  const response = createSuccessResponse(machines);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Sawing machine request is too large.", 413);
  const parsed = sawingMachineSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid sawing machine."
    );
  }
  if (parsed.data.expectedVersion !== null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New sawing machines cannot include an existing version."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_sawing_machine", {
    p_area: parsed.data.area,
    p_expected_version: null,
    p_name: parsed.data.name,
    p_sawing_machine_id: null,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/sawing-machines",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.sawing_machine_id) {
    logDatabaseError({
      error: { message: "save_sawing_machine returned no usable row" },
      method: request.method,
      route: "/api/sawing-machines",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Sawing machine could not be saved.", 500);
  }
  return createSuccessResponse(result.sawing_machine_id, 201);
}
