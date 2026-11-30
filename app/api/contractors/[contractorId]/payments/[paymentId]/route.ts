import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { contractorPaymentSchema } from "@/lib/validations/contractor";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 65_536;

interface PaymentRouteContext {
  params: Promise<{ contractorId: string; paymentId: string }>;
}

interface SaveResult {
  payment_id: string | null;
  version: number;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This payment cannot be deleted.",
  duplicateMessage: "This payment already exists.",
  identityMessage: "This payment cannot be changed.",
  notFoundMessage: "Payment not found.",
  noun: "contractor",
  unavailableMessage: "Payment could not be saved.",
};

const deleteErrorSpec: MasterErrorSpec = {
  ...errorSpec,
  unavailableMessage: "Payment could not be deleted.",
};

export async function PATCH(request: Request, { params }: PaymentRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { contractorId, paymentId } = await params;
  if (!(z.uuid().safeParse(contractorId).success && z.uuid().safeParse(paymentId).success)) {
    return createErrorResponse("NOT_FOUND", "Payment not found.", 404);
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
    p_payment_id: paymentId,
    p_reference: parsed.data.reference,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/contractors/[contractorId]/payments/[paymentId]",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.payment_id) {
    logDatabaseError({
      error: { message: "save_contractor_payment returned no usable row" },
      method: request.method,
      route: "/api/contractors/[contractorId]/payments/[paymentId]",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Payment could not be saved.", 500);
  }
  return createSuccessResponse(result.payment_id);
}

export async function DELETE(request: Request, { params }: PaymentRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { contractorId, paymentId } = await params;
  if (!(z.uuid().safeParse(contractorId).success && z.uuid().safeParse(paymentId).success)) {
    return createErrorResponse("NOT_FOUND", "Payment not found.", 404);
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return createErrorResponse("VALIDATION_ERROR", "An expected contractor version is required.");
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return createErrorResponse("VALIDATION_ERROR", "An expected contractor version is required.");
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_contractor_payment", {
    p_contractor_id: contractorId,
    p_expected_version: version.data,
    p_payment_id: paymentId,
  });
  if (deleteError) {
    return logDatabaseFailure(
      masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete"),
      {
        error: deleteError,
        method: request.method,
        route: "/api/contractors/[contractorId]/payments/[paymentId]",
        userId: authorization.session.userId,
      }
    );
  }

  return createSuccessResponse(null);
}
