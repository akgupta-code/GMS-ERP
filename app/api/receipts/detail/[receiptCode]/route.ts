import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const receiptCodeSchema = z.string().regex(/^RCV-(\d{1,16})$/);
const MAX_RECEIPT_NUMBER = 9_007_199_254_740_991;

const lineSchema = z.object({
  block_code: z.string(),
  height: z.string(),
  length: z.string(),
  measured: z.boolean(),
  volume: z.string().nullable(),
  width: z.string(),
});

const detailSchema = z.object({
  carrier_name: z.string(),
  lines: z.array(lineSchema),
  measured: z.boolean(),
  notes: z.string(),
  quarry_name: z.string(),
  receipt_number: z.number().int(),
  received_at: z.string(),
  transport_charge: z.string().nullable(),
  vehicle_no: z.string().nullable(),
  volume: z.string().nullable(),
});

interface ReceiptDetailRouteContext {
  params: Promise<{ receiptCode: string }>;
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

export async function GET(request: Request, { params }: ReceiptDetailRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { receiptCode } = await params;
  const match = receiptCodeSchema.safeParse(receiptCode);
  const receiptNumber = match.success ? Number(match.data.slice(4)) : 0;
  if (!match.success || receiptNumber < 1 || receiptNumber > MAX_RECEIPT_NUMBER) {
    return noStore(createErrorResponse("NOT_FOUND", "Receipt not found.", 404));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_receipt_detail", {
      p_receipt_number: receiptNumber,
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
      route: "/api/receipts/detail/[receiptCode]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The receipt could not be loaded.", 500));
  }
  // The RPC returns null for an unknown receipt rather than raising.
  if (data === null) return noStore(createErrorResponse("NOT_FOUND", "Receipt not found.", 404));

  const parsed = detailSchema.safeParse(data);
  if (!parsed.success) {
    logDatabaseError({
      error: { message: "get_receipt_detail returned no usable body" },
      method: request.method,
      route: "/api/receipts/detail/[receiptCode]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The receipt could not be loaded.", 500));
  }

  const detail = parsed.data;
  return noStore(
    createSuccessResponse({
      carrierName: detail.carrier_name,
      lines: detail.lines.map((line) => ({
        blockCode: line.block_code,
        height: line.height,
        length: line.length,
        measured: line.measured,
        volume: line.volume,
        width: line.width,
      })),
      measured: detail.measured,
      notes: detail.notes,
      quarryName: detail.quarry_name,
      receiptNumber: detail.receipt_number,
      receivedAt: detail.received_at,
      transportCharge: detail.transport_charge,
      vehicleNo: detail.vehicle_no,
      volume: detail.volume,
    })
  );
}
