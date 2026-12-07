import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const blockCodeSchema = z.string().regex(/^[A-Z0-9]{2,8}-\d{1,16}(?:-\d{2})?$/);

const receivingSchema = z.object({
  height: z.string().nullable(),
  length: z.string().nullable(),
  measured: z.boolean(),
  received: z.boolean(),
  variance: z.string().nullable(),
  volume: z.string().nullable(),
  width: z.string().nullable(),
});

const batchSchema = z.object({
  block_codes: z.array(z.string()),
  total_billed: z.string().nullable(),
  total_cost: z.string().nullable(),
});

const detailSchema = z.object({
  batch: batchSchema,
  billed_quantity: z.string().nullable(),
  block_code: z.string(),
  colour_name: z.string(),
  has_billed_quantity: z.boolean(),
  marked: z.string(),
  notes: z.string(),
  price: z.string().nullable(),
  purchase_number: z.number().int(),
  quarry_name: z.string(),
  receiving: receivingSchema,
  status: z.string(),
  unit: z.string(),
});

interface BlockPurchaseDetailRouteContext {
  params: Promise<{ blockCode: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export async function GET(request: Request, { params }: BlockPurchaseDetailRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { blockCode } = await params;
  if (!blockCodeSchema.safeParse(blockCode).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Block not found.", 404));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_block_purchase_detail", {
      p_block_code: blockCode,
    }),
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
      route: "/api/purchases/detail/[blockCode]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The block purchase could not be loaded.", 500)
    );
  }
  // The RPC returns null for an unknown block rather than raising.
  if (data === null) return noStore(createErrorResponse("NOT_FOUND", "Block not found.", 404));

  const parsed = detailSchema.safeParse(data);
  if (!parsed.success) {
    logDatabaseError({
      error: { message: "get_block_purchase_detail returned no usable body" },
      method: request.method,
      route: "/api/purchases/detail/[blockCode]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The block purchase could not be loaded.", 500)
    );
  }

  const detail = parsed.data;
  return noStore(
    createSuccessResponse({
      batch: {
        blockCodes: detail.batch.block_codes,
        totalBilled: detail.batch.total_billed,
        totalCost: detail.batch.total_cost,
      },
      billedQuantity: detail.billed_quantity,
      blockCode: detail.block_code,
      colourName: detail.colour_name,
      hasBilledQuantity: detail.has_billed_quantity,
      marked: detail.marked,
      notes: detail.notes,
      price: detail.price,
      purchaseNumber: detail.purchase_number,
      quarryName: detail.quarry_name,
      receiving: {
        height: detail.receiving.height,
        length: detail.receiving.length,
        measured: detail.receiving.measured,
        received: detail.receiving.received,
        variance: detail.receiving.variance,
        volume: detail.receiving.volume,
        width: detail.receiving.width,
      },
      status: detail.status,
      unit: detail.unit,
    })
  );
}
