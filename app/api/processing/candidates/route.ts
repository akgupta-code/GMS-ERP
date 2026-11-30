import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { optionPage, parseOptionQuery } from "@/lib/api/option-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const STAGE = z.enum(["Grinding", "Curing", "Polishing"]);

const candidateSchema = z.object({
  block_code: z.string(),
  eligible_slabs: z.number().int().nonnegative(),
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
  return noStore(
    createErrorResponse("VALIDATION_ERROR", "Invalid processing candidate parameters.")
  );
}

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

  // The picker's own page parameters plus the one stage it reads; anything else is refused.
  const params = new URL(request.url).searchParams;
  const stageValues = params.getAll("stage");
  if (stageValues.length !== 1) return invalidParameters();
  const stage = STAGE.safeParse(stageValues[0]);
  if (!stage.success) return invalidParameters();
  const page = new URLSearchParams(params);
  page.delete("stage");
  const option = parseOptionQuery(page);
  if (option === null) return invalidParameters();

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("processing_candidates", {
      p_page: option.page,
      p_page_size: option.pageSize,
      p_search: option.search,
      p_stage: stage.data,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "processing_candidates returned no data" },
      method: request.method,
      route: "/api/processing/candidates",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The processing form could not be loaded.", 500)
    );
  }

  const rows = z.array(candidateSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "processing_candidates returned no usable rows" },
      method: request.method,
      route: "/api/processing/candidates",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The processing form could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse(
      optionPage(
        rows.data.map((row) => ({
          blockCode: row.block_code,
          eligibleSlabs: row.eligible_slabs,
          pieceCode: row.piece_code,
          sawingNumber: row.sawing_number,
        })),
        rows.data[0]?.total_count ?? 0
      )
    )
  );
}
