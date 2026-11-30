import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import type { DressingReadRow } from "@/lib/mappers/dressing";
import { mapLotFormContextRows } from "@/lib/mappers/lot-form-context";
import type { ProcessingReadRow } from "@/lib/mappers/processing";
import type { PurchaseReadRow } from "@/lib/mappers/purchase";
import type { ReceiptReadRow } from "@/lib/mappers/receipt";
import type { SawingReadRow } from "@/lib/mappers/sawing";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ROUTE = "/api/lots/piece-slabs";
const MAX_PIECE_LENGTH = 200;

const rowsSchema = z.object({
  dressing: z.array(z.unknown()),
  processing: z.array(z.unknown()),
  purchases: z.array(z.unknown()),
  receipts: z.array(z.unknown()),
  sawing: z.array(z.unknown()),
});

const pieceSchema = z.object({ piece: z.string(), records: rowsSchema });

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
  return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid lot piece parameters."));
}

/**
 * One picked piece's whole slab set with its cost subgraph, read when the picker shows it. The
 * individual grid keeps its unavailable siblings and the summary keeps its cost, while the form
 * context stays bounded to the edited lot.
 */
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
  const piece = params.get("piece");
  if (
    [...params.keys()].some((key) => key !== "piece") ||
    params.getAll("piece").length !== 1 ||
    piece === null ||
    piece.length === 0 ||
    piece.length > MAX_PIECE_LENGTH
  ) {
    return invalidParameters();
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("lot_piece_slabs", { p_piece: piece }),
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
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The piece could not be loaded.", 500));
  }

  // The read answers null for a piece that no longer exists.
  if (data === null)
    return noStore(createErrorResponse("NOT_FOUND", "The piece was not found.", 404));
  const read = pieceSchema.safeParse(data);
  if (!read.success) {
    logDatabaseError({
      error: { message: "lot_piece_slabs returned no usable body" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The piece could not be loaded.", 500));
  }

  const mapped = mapLotFormContextRows({
    dressing: read.data.records.dressing as unknown as DressingReadRow[],
    processing: read.data.records.processing as unknown as ProcessingReadRow[],
    purchases: read.data.records.purchases as unknown as PurchaseReadRow[],
    receipts: read.data.records.receipts as unknown as ReceiptReadRow[],
    sawing: read.data.records.sawing as unknown as SawingReadRow[],
  });

  return noStore(
    createSuccessResponse({
      piece: read.data.piece,
      records: {
        blocks: mapped.blocks,
        lots: mapped.lots,
        pieces: mapped.pieces,
        processing: mapped.processing,
        receiving: mapped.receipts,
        sawing: mapped.sawing,
        slabs: mapped.slabs,
      },
    })
  );
}
