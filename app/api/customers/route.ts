import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { type CustomerRow, mapCustomerRows } from "@/lib/mappers/customer";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { customerSchema } from "@/lib/validations/customer";

const MAX_BODY_BYTES = 65_536;

interface SaveResult {
  customer_id: string | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage:
    "This record is used by factory entries or transport rates and cannot be deleted.",
  duplicateMessage: "A record with this name already exists.",
  identityMessage:
    "This record is in use. Keep its name, identity, and units unchanged; rates can still be updated.",
  notFoundMessage: "Customer not found.",
  noun: "customer",
  unavailableMessage: "Customer could not be saved.",
};

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_customers");
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/customers",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Customers could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const customers = mapCustomerRows((data ?? []) as CustomerRow[]);

  const response = createSuccessResponse(customers);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Customer request is too large.", 413);
  const parsed = customerSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid customer."
    );
  }
  if (parsed.data.expectedVersion !== null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New customers cannot include an existing version."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_customer", {
    p_agency_name: parsed.data.agencyName,
    p_contacts: parsed.data.contacts,
    p_customer_id: null,
    p_customer_type: parsed.data.customerType,
    p_expected_version: null,
    p_name: parsed.data.name,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/customers",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.customer_id) {
    logDatabaseError({
      error: { message: "save_customer returned no usable row" },
      method: request.method,
      route: "/api/customers",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Customer could not be saved.", 500);
  }
  return createSuccessResponse(result.customer_id, 201);
}
