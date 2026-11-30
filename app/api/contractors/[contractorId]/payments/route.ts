import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { contractorPaymentSchema } from "@/lib/validations/contractor";

const MAX_BODY_BYTES = 65_536;

interface PaymentsRouteContext {
  params: Promise<{ contractorId: string }>;
}

interface SaveResult {
  payment_id: string | null;
  version: number;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This payment cannot be deleted.",
  duplicateMessage: "This payment already exists.",
  identityMessage: "This payment cannot be changed.",
  notFoundMessage: "Contractor not found.",
  noun: "contractor",
  unavailableMessage: "Payment could not be saved.",
};

export async function POST(request: Request, { params }: PaymentsRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { contractorId } = await params;
  if (!z.uuid().safeParse(contractorId).success) {
    return createErrorResponse("NOT_FOUND", "Contractor not found.", 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Payment request is too large.", 413);
  const parsed = contractorPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid payment."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_contractor_payment", {
    p_amount: parsed.data.amount,
    p_contractor_id: contractorId,
    p_expected_version: parsed.data.expectedVersion,
    p_notes: parsed.data.notes,
    p_payment_date: parsed.data.date,
    p_payment_id: null,
    p_reference: parsed.data.reference,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/contractors/[contractorId]/payments",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.payment_id) {
    logDatabaseError({
      error: { message: "save_contractor_payment returned no usable row" },
      method: request.method,
      route: "/api/contractors/[contractorId]/payments",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Payment could not be saved.", 500);
  }
  return createSuccessResponse(result.payment_id, 201);
}
