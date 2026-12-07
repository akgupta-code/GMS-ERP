import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const MAX_SCRAP_IDS = 200;
const MAX_PROCESSING_NUMBERS = 200;
const MAX_SLAB_CODES = 500;
const ALLOWED_PARAMS = new Set(["scrapId", "processingNumber", "slabCode"]);
const PROCESSING_NUMBER = /^[1-9]\d{0,14}$/;

const lossRowSchema = z.object({
  amount: z.coerce.number().nonnegative(),
  scrap_id: z.uuid(),
  slab_code: z.string(),
});

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/** The filters as the RPC takes them: null for an absent list, so the RPC reads only what was asked. */
function parseFilters(search: URLSearchParams) {
  const scrapIds = search.getAll("scrapId");
  const processingNumbers = search.getAll("processingNumber");
  const slabCodes = search.getAll("slabCode");
  const parsed = z
    .object({
      processingNumbers: z
        .array(z.string().regex(PROCESSING_NUMBER).transform(Number))
        .max(MAX_PROCESSING_NUMBERS),
      scrapIds: z.array(z.uuid()).max(MAX_SCRAP_IDS),
      slabCodes: z.array(z.string().trim().min(1).max(200)).max(MAX_SLAB_CODES),
    })
    .safeParse({ processingNumbers, scrapIds, slabCodes });
  if (!parsed.success) return null;
  return {
    processingNumbers:
      parsed.data.processingNumbers.length > 0 ? parsed.data.processingNumbers : null,
    scrapIds: parsed.data.scrapIds.length > 0 ? parsed.data.scrapIds : null,
    slabCodes: parsed.data.slabCodes.length > 0 ? parsed.data.slabCodes : null,
  };
}

export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));

  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return noStore(authorization.error);

  const search = new URL(request.url).searchParams;
  if ([...new Set(search.keys())].some((key) => !ALLOWED_PARAMS.has(key))) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid scrap cost parameters."));
  }
  const filters = parseFilters(search);
  if (filters === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid scrap cost parameters."));
  }
  if (
    filters.scrapIds === null &&
    filters.processingNumbers === null &&
    filters.slabCodes === null
  ) {
    return noStore(createSuccessResponse({ losses: [] }));
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("scrap_cost_not_recovered", {
    p_processing_numbers: filters.processingNumbers,
    p_scrap_ids: filters.scrapIds,
    p_slab_codes: filters.slabCodes,
  });

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "scrap_cost_not_recovered returned no data" },
      method: request.method,
      route: "/api/scrap/cost-not-recovered",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Scrap costs could not be loaded.", 500));
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return noStore(sessionError);

  const rows = z.array(lossRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "scrap_cost_not_recovered returned no usable rows" },
      method: request.method,
      route: "/api/scrap/cost-not-recovered",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Scrap costs could not be loaded.", 500));
  }

  return noStore(
    createSuccessResponse({
      losses: rows.data.map((row) => ({
        amount: row.amount,
        scrapId: row.scrap_id,
        slabCode: row.slab_code,
      })),
    })
  );
}
