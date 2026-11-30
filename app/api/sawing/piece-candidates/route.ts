import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { optionPage, parseOptionQuery } from "@/lib/api/option-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ROUTE = "/api/sawing/piece-candidates";

const candidateRowSchema = z.object({
  block_code: z.string(),
  dressing_number: z.number().int().positive(),
  height: z.string(),
  length: z.string(),
  material: z.string(),
  piece_code: z.string(),
  total_count: z.number().int().nonnegative(),
  width: z.string(),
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

  const query = parseOptionQuery(new URL(request.url).searchParams);
  if (query === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid sawing candidate parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("sawing_piece_candidates", {
      p_page: query.page,
      p_page_size: query.pageSize,
      p_search: query.search,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "sawing_piece_candidates returned no data" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The dressed pieces could not be loaded.", 500)
    );
  }

  const rows = z.array(candidateRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "sawing_piece_candidates returned no usable rows" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The dressed pieces could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse(
      optionPage(
        rows.data.map((row) => ({
          blockCode: row.block_code,
          code: row.piece_code,
          dressingNumber: row.dressing_number,
          height: row.height,
          length: row.length,
          material: row.material,
          width: row.width,
        })),
        rows.data[0]?.total_count ?? 0
      )
    )
  );
}
