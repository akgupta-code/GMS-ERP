import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { mapContractorLedgerRows } from "@/lib/mappers/contractor-ledger";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ContractorLedgers } from "@/types/contractor";

/**
 * The contractor ledger's one read: every account's months, payments and balance, computed by
 * `get_contractor_ledger()` so no factory list is walked in the browser.
 */
export async function GET(request: Request) {
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const params = new URL(request.url).searchParams;
  if ([...params.keys()].length > 0) {
    return createErrorResponse("VALIDATION_ERROR", "Invalid contractor ledger parameters.");
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_contractor_ledger", { p_contractor_id: null });
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/contractors/ledger",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Contractor earnings could not be loaded.", 500);
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  let ledgers: ContractorLedgers;
  try {
    ledgers = mapContractorLedgerRows((data ?? []) as unknown[]);
  } catch (mapperError) {
    logDatabaseError({
      context: { stage: "mapContractorLedgerRows" },
      error: mapperError,
      method: request.method,
      route: "/api/contractors/ledger",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Contractor earnings could not be loaded.", 500);
  }

  return createSuccessResponse(ledgers);
}
