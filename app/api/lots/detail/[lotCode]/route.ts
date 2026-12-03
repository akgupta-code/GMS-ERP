import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface LotDetailRouteContext {
  params: Promise<{ lotCode: string }>;
}

const LOT_CODE = z
  .string()
  .regex(/^LOT-(0*[1-9]\d*)$/)
  .transform((value) => Number(value.slice("LOT-".length)));

const dimensionSchema = z.object({
  available: z.number().int().nonnegative(),
  count: z.number().int().nonnegative(),
  height: z.string().nullable(),
  length: z.string().nullable(),
});

const admissionSchema = z.object({
  area_sqft: z.string(),
  slab_code: z.string(),
  stocked_on: z.string(),
});

const stagesSchema = z.object({
  curing: z.string(),
  dressing: z.string(),
  grinding: z.string(),
  polishing: z.string(),
  purchase: z.string(),
  sawing: z.string(),
  scrap: z.string(),
  transport: z.string(),
});

const detailSchema = z.object({
  admissions: z.array(admissionSchema),
  area: z.string(),
  available_slabs: z.number().int().nonnegative(),
  average_cost: z.string().nullable(),
  breakdown_available: z.boolean(),
  dimensions: z.array(dimensionSchema),
  lot_number: z.number().int().positive(),
  movable_count: z.number().int().nonnegative(),
  name: z.string(),
  notes: z.string(),
  production_cost: z.string().nullable(),
  quoted_price: z.string().nullable(),
  remaining_area: z.string().nullable(),
  remaining_count: z.number().int().nonnegative().nullable(),
  reserved_slabs: z.number().int().nonnegative(),
  slab_uins: z.string(),
  source_quarry: z.string(),
  stages: stagesSchema.nullable(),
  stocked_at: z.string(),
  total_slabs: z.number().int().nonnegative(),
});

const notFoundError = () => createErrorResponse("NOT_FOUND", "Lot not found.", 404);

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export async function GET(request: Request, { params }: LotDetailRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  if ([...new URL(request.url).searchParams.keys()].length > 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid lot detail parameters."));
  }

  const { lotCode } = await params;
  const parsedCode = LOT_CODE.safeParse(lotCode);
  if (!(parsedCode.success && Number.isSafeInteger(parsedCode.data))) {
    return noStore(notFoundError());
  }
  const lotNumber = parsedCode.data;

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_lot_detail", { p_lot_number: lotNumber }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/lots/detail/[lotCode]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot could not be loaded.", 500));
  }
  // The RPC answers null for an unknown lot rather than raising.
  if (data === null) return noStore(notFoundError());

  const detail = detailSchema.safeParse(data);
  if (!detail.success) {
    logDatabaseError({
      error: { message: "get_lot_detail returned no usable body" },
      method: request.method,
      route: "/api/lots/detail/[lotCode]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot could not be loaded.", 500));
  }

  return noStore(
    createSuccessResponse({
      admissions: detail.data.admissions.map((admission) => ({
        areaSqft: admission.area_sqft,
        slabCode: admission.slab_code,
        stockedOn: admission.stocked_on,
      })),
      area: detail.data.area,
      availableSlabs: detail.data.available_slabs,
      averageCost: detail.data.average_cost,
      breakdownAvailable: detail.data.breakdown_available,
      dimensions: detail.data.dimensions.map((group) => ({
        available: group.available,
        count: group.count,
        height: group.height,
        length: group.length,
      })),
      lotNumber: detail.data.lot_number,
      movableCount: detail.data.movable_count,
      name: detail.data.name,
      notes: detail.data.notes,
      productionCost: detail.data.production_cost,
      quotedPrice: detail.data.quoted_price,
      remainingArea: detail.data.remaining_area,
      remainingCount: detail.data.remaining_count,
      reservedSlabs: detail.data.reserved_slabs,
      slabUins: detail.data.slab_uins,
      sourceQuarry: detail.data.source_quarry,
      stages: detail.data.stages,
      stockedAt: detail.data.stocked_at,
      totalSlabs: detail.data.total_slabs,
    })
  );
}
