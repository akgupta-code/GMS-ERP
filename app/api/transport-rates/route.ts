import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import type { TransportRateRow } from "@/lib/mappers/transport-rate";
import { emptyTransportRateUsage, mapTransportRate } from "@/lib/mappers/transport-rate";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { transportRateSchema } from "@/lib/validations/transport-rate";
import type { TransportRate } from "@/types/transport-rate";

const MAX_BODY_BYTES = 65_536;

interface TransportRateUsageRow {
  transport_rate_id: string;
}

interface SaveResult {
  transport_rate_id: string | null;
}

const errorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This transport rate is in use and its identity cannot be changed.",
  duplicateMessage: "This carrier and quarry already have a rate. Edit the existing rate.",
  identityMessage: "This transport rate is in use and its identity cannot be changed.",
  messageOverrides: { "23503": "Select an existing carrier and quarry." },
  notFoundMessage: "Transport rate not found.",
  noun: "transport rate",
  unavailableMessage: "Transport rate could not be saved.",
  validationMessage: "Check the transport rate details.",
};

// A new rate has no stored row, so an identity lock, stale version or missing record stays
// an unexpected failure rather than a conflict or 404.
const createErrorSpec: MasterErrorSpec = {
  ...errorSpec,
  unexpectedCodes: ["PT423", "PT409", "P0002"],
};

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  const [ratesResult, usageResult] = await Promise.all([
    supabase.rpc("list_transport_rates"),
    supabase.rpc("list_transport_rate_usage"),
  ]);

  if (ratesResult.error || usageResult.error) {
    logDatabaseError({
      error: ratesResult.error ?? usageResult.error,
      method: request.method,
      route: "/api/transport-rates",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Transport rates could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const used = new Set(
    ((usageResult.data ?? []) as TransportRateUsageRow[]).map((row) => row.transport_rate_id)
  );
  const rates: TransportRate[] = ((ratesResult.data ?? []) as TransportRateRow[]).map((row) =>
    mapTransportRate(
      row,
      used.has(row.transport_rate_id) ? { used: true } : emptyTransportRateUsage()
    )
  );

  const response = createSuccessResponse(rates);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Transport rate request is too large.", 413);
  const parsed = transportRateSchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid transport rate."
    );
  }
  if (parsed.data.expectedVersion !== null) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New transport rates cannot include an existing version."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_transport_rate", {
    p_carrier_id: parsed.data.carrierId,
    p_expected_version: null,
    p_quarry_id: parsed.data.quarryId,
    p_rate: parsed.data.rate,
    p_transport_rate_id: null,
  });

  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, createErrorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/transport-rates",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.transport_rate_id) {
    logDatabaseError({
      error: { message: "save_transport_rate returned no usable row" },
      method: request.method,
      route: "/api/transport-rates",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Transport rate could not be saved.", 500);
  }
  return createSuccessResponse(result.transport_rate_id, 201);
}
