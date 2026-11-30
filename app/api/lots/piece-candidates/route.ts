import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { optionPage, parseOptionQuery } from "@/lib/api/option-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ROUTE = "/api/lots/piece-candidates";
const MAX_BLOCK_LENGTH = 200;

const candidateSchema = z.object({
  block_code: z.string(),
  candidate_slabs: z.number().int().nonnegative(),
  piece_code: z.string(),
  sawing_number: z.number().int().positive(),
  total_count: z.number().int().nonnegative(),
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

function invalidParameters() {
  return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid lot piece parameters."));
}

/**
 * The lot piece picker's page read. `search`, `page` and `pageSize` are the shared picker's own
 * parameters; `block` is the organise dialog's, so that block's pieces come first. The shared parser
 * judges everything else.
 */
export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const params = new URL(request.url).searchParams;
  const block = params.get("block");
  if (
    params.getAll("block").length > 1 ||
    (block !== null && (block.length === 0 || block.length > MAX_BLOCK_LENGTH))
  ) {
    return invalidParameters();
  }
  const optionParams = new URLSearchParams(params);
  optionParams.delete("block");
  const option = parseOptionQuery(optionParams);
  if (option === null) return invalidParameters();

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("lot_piece_candidates", {
      p_block: block,
      p_page: option.page,
      p_page_size: option.pageSize,
      p_search: option.search,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "lot_piece_candidates returned no data" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The lot pieces could not be loaded.", 500)
    );
  }

  const rows = z.array(candidateSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "lot_piece_candidates returned no usable rows" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The lot pieces could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse(
      optionPage(
        rows.data.map((row) => ({
          blockCode: row.block_code,
          candidateSlabs: row.candidate_slabs,
          pieceCode: row.piece_code,
          sawingNumber: row.sawing_number,
        })),
        rows.data[0]?.total_count ?? 0
      )
    )
  );
}
