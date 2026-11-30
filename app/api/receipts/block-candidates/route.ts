import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { optionPage, parseOptionQuery } from "@/lib/api/option-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const candidateSchema = z.object({
  block_code: z.string(),
  block_position: z.number().int().positive(),
  colour: z.string(),
  marked: z.string(),
  purchase_number: z.number().int().positive(),
  quarry: z.string(),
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
    createErrorResponse("VALIDATION_ERROR", "Invalid receiving candidate parameters.")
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

  // The picker's own page parameters plus the one quarry it reads; anything else is refused.
  const params = new URL(request.url).searchParams;
  const quarryValues = params.getAll("quarry");
  if (quarryValues.length !== 1) return invalidParameters();
  const quarry = quarryValues[0].trim();
  if (quarry === "" || quarry.length > 200) return invalidParameters();
  const page = new URLSearchParams(params);
  page.delete("quarry");
  const option = parseOptionQuery(page);
  if (option === null) return invalidParameters();

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("receiving_block_candidates", {
      p_page: option.page,
      p_page_size: option.pageSize,
      p_quarry: quarry,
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
      error: error ?? { message: "receiving_block_candidates returned no data" },
      method: request.method,
      route: "/api/receipts/block-candidates",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The receiving form could not be loaded.", 500)
    );
  }

  const rows = z.array(candidateSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "receiving_block_candidates returned no usable rows" },
      method: request.method,
      route: "/api/receipts/block-candidates",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The receiving form could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse(
      optionPage(
        rows.data.map((row) => ({
          blockCode: row.block_code,
          blockPosition: row.block_position,
          colour: row.colour,
          marked: row.marked,
          purchaseNumber: row.purchase_number,
          quarry: row.quarry,
        })),
        rows.data[0]?.total_count ?? 0
      )
    )
  );
}
