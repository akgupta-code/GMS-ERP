import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import type { DressingReadRow } from "@/lib/mappers/dressing";
import type { LotReadRow } from "@/lib/mappers/lot";
import { mapLotFormContextRows } from "@/lib/mappers/lot-form-context";
import type { ProcessingReadRow } from "@/lib/mappers/processing";
import type { PurchaseReadRow } from "@/lib/mappers/purchase";
import type { ReceiptReadRow } from "@/lib/mappers/receipt";
import type { SawingReadRow } from "@/lib/mappers/sawing";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { FactoryEditRow } from "@/types/factory-edit-record";

const LOT_CODE = /^LOT-[1-9][0-9]{0,15}$/;

const rowsSchema = z.object({
  dressing: z.array(z.unknown()),
  lots: z.array(z.unknown()),
  processing: z.array(z.unknown()),
  purchases: z.array(z.unknown()),
  receipts: z.array(z.unknown()),
  sawing: z.array(z.unknown()),
});

const contextSchema = z.object({ next_reference: z.string(), records: rowsSchema });

/** The edited lot's uuid and version, the two values its save addresses. */
const editRowSchema = z.object({
  lot_id: z.uuid(),
  version: z.number().int().positive(),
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
  return createErrorResponse("VALIDATION_ERROR", "Invalid lot form parameters.");
}

/** The lot create/edit form's candidates and preview rows; `lot` selects the edited lot. */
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
    params.getAll("lot").length > 1 ||
    (lotCode !== null && !LOT_CODE.test(lotCode))
  ) {
    return noStore(invalidParameters());
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("lot_form_context", { p_lot_code: lotCode }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    // `lot_form_context` raises this for a code no lot carries, as the other lot reads answer.
    if (error.code === "P0002") {
      return noStore(createErrorResponse("NOT_FOUND", "Lot not found.", 404));
    }
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/lots/form-context",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot form could not be loaded.", 500));
  }
  if (data === null) {
    logDatabaseError({
      error: { message: "lot_form_context returned no data" },
      method: request.method,
      route: "/api/lots/form-context",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot form could not be loaded.", 500));
  }

  const context = contextSchema.safeParse(data);
  if (!context.success) {
    logDatabaseError({
      error: { message: "lot_form_context returned no usable body" },
      method: request.method,
      route: "/api/lots/form-context",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot form could not be loaded.", 500));
  }

  const mapped = mapLotFormContextRows({
    dressing: context.data.records.dressing as unknown as DressingReadRow[],
    lots: context.data.records.lots as unknown as LotReadRow[],
    processing: context.data.records.processing as unknown as ProcessingReadRow[],
    purchases: context.data.records.purchases as unknown as PurchaseReadRow[],
    receipts: context.data.records.receipts as unknown as ReceiptReadRow[],
    sawing: context.data.records.sawing as unknown as SawingReadRow[],
  });

  // The edited lot's own row is the write target the editor saves against.
  let edit: FactoryEditRow | undefined;
  const editRow = editRowSchema.safeParse(context.data.records.lots[0]);
  if (lotCode !== null && editRow.success) {
    edit = {
      canEdit: true,
      reference: lotCode,
      target: { expectedVersion: editRow.data.version, recordId: editRow.data.lot_id },
    };
  }

  return noStore(
    createSuccessResponse({
      ...(edit === undefined ? {} : { edit }),
      nextReference: context.data.next_reference,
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
