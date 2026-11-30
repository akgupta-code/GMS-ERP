import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { parseQuarryColoursQuery } from "@/lib/api/master-value-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { QuarryColour } from "@/types/master-value";

const colourSchema = z.object({
  colour_id: z.uuid(),
  name: z.string(),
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

/** One quarry's colours for the colour picker and its single-colour autofill. */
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

  const query = parseQuarryColoursQuery(new URL(request.url).searchParams);
  if (query === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid colour parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("quarry_colour_options", { p_quarry_id: query.quarry }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "quarry_colour_options returned no data" },
      method: request.method,
      route: "/api/quarry-colours",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Colours could not be loaded.", 500));
  }

  const rows = z.array(colourSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "quarry_colour_options returned no usable rows" },
      method: request.method,
      route: "/api/quarry-colours",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Colours could not be loaded.", 500));
  }

  return noStore(
    createSuccessResponse<{ colours: QuarryColour[] }>({
      colours: rows.data.map((row) => ({ id: row.colour_id, name: row.name })),
    })
  );
}
