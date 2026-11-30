import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { type DressingMachineRow, mapDressingMachine } from "@/lib/mappers/dressing-machine";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { dressingMachineSchema } from "@/lib/validations/dressing-machine";

const MAX_BODY_BYTES = 65_536;

interface SaveResult {
  dressing_machine_id: string | null;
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

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_dressing_machines");
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/dressing-machines",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Dressing machines could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  // A machine is in use while any dressing cut references it; its name is then locked and
  // it cannot be deleted, while its rate stays editable.
  const machines = ((data ?? []) as DressingMachineRow[]).map((row) => mapDressingMachine(row));

  const response = createSuccessResponse(machines);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Dressing machine request is too large.", 413);
  const parsed = dressingMachineSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid dressing machine."
    );
  }
  if (parsed.data.expectedVersion !== null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New dressing machines cannot include an existing version."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_dressing_machine", {
    p_dressing_machine_id: null,
    p_expected_version: null,
    p_name: parsed.data.name,
    p_rate: parsed.data.rate,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/dressing-machines",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.dressing_machine_id) {
    logDatabaseError({
      error: { message: "save_dressing_machine returned no usable row" },
      method: request.method,
      route: "/api/dressing-machines",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Dressing machine could not be saved.", 500);
  }
  return createSuccessResponse(result.dressing_machine_id, 201);
}
