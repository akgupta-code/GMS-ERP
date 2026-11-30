import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  confirmMasterRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { emptyQuarryUsage, mapQuarry } from "@/lib/mappers/quarry";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { quarrySchema } from "@/lib/validations/quarry";
import type { QuarryUsage } from "@/types/quarry";

const MAX_BODY_BYTES = 65_536;

interface QuarryUsageRow {
  allocated_year: number | null;
  colour_id: string | null;
  quarry_id: string;
}

interface SaveResult {
  quarry_id: string | null;
}

const duplicateMessage = "That quarry name, block prefix or colour name is already in use.";

// A new quarry has no stored row, so a missing record or a broken reference stays an
// unexpected failure, and both identity codes mean the name, prefix or colour is taken.
const errorSpec: MasterErrorSpec = {
  deleteInUseMessage: duplicateMessage,
  duplicateMessage,
  identityMessage: duplicateMessage,
  messageOverrides: {
    "22023": "Check the quarry details and colours.",
    PT409: duplicateMessage,
    PT423: duplicateMessage,
  },
  notFoundMessage: "Quarry not found.",
  noun: "quarry",
  unavailableMessage: "Quarry could not be saved.",
  unexpectedCodes: ["P0002", "23503"],
};

export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const supabase = await createServerSupabaseClient();
  const [quarriesResult, usageResult] = await Promise.all([
    supabase
      .from("quarries")
      .select(
        "id,name,abbreviation,opening_block_number,opening_block_year,version,created_at,quarry_colours(id,name,sort_order)"
      )
      .order("created_at")
      .order("id"),
    supabase.rpc("list_quarry_usage"),
  ]);

  if (quarriesResult.error || usageResult.error) {
    logDatabaseError({
      error: quarriesResult.error ?? usageResult.error,
      method: request.method,
      route: "/api/quarries",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Quarries could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const usage = new Map<string, { allocatedYears: Set<number>; colourIds: Set<string> }>();
  for (const row of (usageResult.data ?? []) as QuarryUsageRow[]) {
    let entry = usage.get(row.quarry_id);
    if (!entry) {
      entry = { allocatedYears: new Set(), colourIds: new Set() };
      usage.set(row.quarry_id, entry);
    }
    if (row.colour_id) entry.colourIds.add(row.colour_id);
    if (row.allocated_year !== null) entry.allocatedYears.add(row.allocated_year);
  }
  const usageFor = (quarryId: string): QuarryUsage => {
    const entry = usage.get(quarryId);
    if (!entry) return emptyQuarryUsage();
    return {
      allocatedYears: [...entry.allocatedYears].sort((left, right) => left - right),
      colourIds: [...entry.colourIds],
      used: true,
    };
  };

  const response = createSuccessResponse(
    quarriesResult.data.map((row) => mapQuarry(row, usageFor(row.id)))
  );
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge) return createErrorResponse("VALIDATION_ERROR", "Quarry request is too large.", 413);
  const parsed = quarrySchema.safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid quarry."
    );
  }
  if (parsed.data.expectedVersion !== null || parsed.data.colours.some((colour) => colour.id)) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      "New quarries cannot include existing record IDs."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_quarry", {
    p_abbreviation: parsed.data.abbreviation,
    p_colours: parsed.data.colours,
    p_expected_version: null,
    p_name: parsed.data.name,
    p_opening_block_number: parsed.data.openingBlockNumber,
    p_opening_block_year: parsed.data.openingBlockYear,
    p_quarry_id: null,
  });
  if (error) {
    return logDatabaseFailure(masterRpcError(error.code, error.message, errorSpec, "save"), {
      error,
      method: request.method,
      route: "/api/quarries",
      userId: authorization.session.userId,
    });
  }

  const [result] = (data ?? []) as SaveResult[];
  if (!result?.quarry_id) {
    logDatabaseError({
      error: { message: "save_quarry returned no usable row" },
      method: request.method,
      route: "/api/quarries",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Quarry could not be saved.", 500);
  }
  return createSuccessResponse(result.quarry_id, 201);
}
