import { z } from "zod";
import { formSlabRow, formSlabRowSchema } from "@/lib/api/form-slab-row";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const pieceSlabsSchema = z.object({
  piece: z.string(),
  slabs: z.array(formSlabRowSchema),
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

  const params = new URL(request.url).searchParams;
  for (const key of params.keys()) {
    if (key !== "piece") {
      return noStore(
        createErrorResponse("VALIDATION_ERROR", "Invalid scrap candidate parameters.")
      );
    }
  }
  const piece = params.get("piece");
  if (piece === null || piece.trim() === "" || piece.length > 200) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid scrap candidate parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_slab_scrap_piece_slabs", { p_piece: piece }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_slab_scrap_piece_slabs returned no data" },
      method: request.method,
      route: "/api/scrap/piece-slabs",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The scrap candidates could not be loaded.", 500)
    );
  }

  const result = pieceSlabsSchema.safeParse(data);
  if (!result.success) {
    logDatabaseError({
      error: { message: "get_slab_scrap_piece_slabs returned no usable body" },
      method: request.method,
      route: "/api/scrap/piece-slabs",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The scrap candidates could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse({
      piece: result.data.piece,
      slabs: result.data.slabs.map(formSlabRow),
    })
  );
}
