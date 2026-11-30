import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { type LotCompactSlabRow, mapLotCompactSlabs } from "@/lib/mappers/lot";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const LOT_CODE = /^LOT-[1-9][0-9]{0,15}$/;

const slabSchema = z.object({
  code: z.string(),
  height: z.string(),
  height_override: z.boolean(),
  length: z.string(),
  length_override: z.boolean(),
  lot_code: z.string(),
  material: z.string(),
  piece_code: z.string(),
  serial: z.number().int().positive(),
  slab_id: z.uuid(),
  stage: z.string(),
  status: z.string(),
  thickness: z.string(),
  thickness_override: z.boolean(),
});

const contextSchema = z.object({
  movable: z.array(z.uuid()),
  slabs: z.array(slabSchema),
  source_lot_id: z.uuid(),
  source_version: z.number().int().positive(),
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

/** The move-slabs dialog's movable members and compact source rows for one source lot. */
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
  const lotCode = params.get("lot");
  if (
    [...params.keys()].some((key) => key !== "lot") ||
    params.getAll("lot").length !== 1 ||
    lotCode === null ||
    !LOT_CODE.test(lotCode)
  ) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid transfer parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("lot_transfer_context", { p_lot_code: lotCode }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "lot_transfer_context returned no data" },
      method: request.method,
      route: "/api/lots/transfer-context",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot could not be loaded.", 500));
  }

  const context = contextSchema.safeParse(data);
  if (!context.success) {
    logDatabaseError({
      error: { message: "lot_transfer_context returned no usable body" },
      method: request.method,
      route: "/api/lots/transfer-context",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot could not be loaded.", 500));
  }

  // The compact rows are the dialog's source grid; `movable` is the guard's own answer, as the
  // slab codes the client's records are keyed by.
  const slabs = mapLotCompactSlabs(context.data.slabs as LotCompactSlabRow[]);
  const codes = new Map(context.data.slabs.map((slab) => [slab.slab_id, slab.code] as const));

  return noStore(
    createSuccessResponse({
      movable: context.data.movable.map((id) => codes.get(id) ?? id),
      slabs,
      sourceLotId: context.data.source_lot_id,
      sourceVersion: context.data.source_version,
    })
  );
}
