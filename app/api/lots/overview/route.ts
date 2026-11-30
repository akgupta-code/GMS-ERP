import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const pendingBlockSchema = z.object({
  area: z.string(),
  block_code: z.string(),
  slab_count: z.number().int().nonnegative(),
});

const unquotedLotSchema = z.object({
  area: z.string(),
  lot_code: z.string(),
  name: z.string(),
  slab_count: z.number().int().nonnegative(),
});

const overviewSchema = z.object({
  pending: z.array(pendingBlockSchema),
  unquoted_lots: z.array(unquotedLotSchema),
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
  if ([...params.keys()].length > 0) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid inventory overview parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_inventory_overview"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_inventory_overview returned no data" },
      method: request.method,
      route: "/api/lots/overview",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The inventory overview could not be loaded.", 500)
    );
  }

  const overview = overviewSchema.safeParse(data);
  if (!overview.success) {
    logDatabaseError({
      error: { message: "get_inventory_overview returned no usable body" },
      method: request.method,
      route: "/api/lots/overview",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The inventory overview could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse({
      pending: overview.data.pending.map((block) => ({
        area: block.area,
        blockCode: block.block_code,
        slabCount: block.slab_count,
      })),
      unquotedLots: overview.data.unquoted_lots.map((lot) => ({
        area: lot.area,
        lotCode: lot.lot_code,
        name: lot.name,
        slabCount: lot.slab_count,
      })),
    })
  );
}
