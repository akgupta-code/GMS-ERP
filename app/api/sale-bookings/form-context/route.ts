import { z } from "zod";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import {
  saleBookingNotFoundError,
  saleBookingRpcError,
  saleBookingUnavailableError,
} from "@/lib/api/sale-booking-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { formRecords } from "@/lib/factory/form-context";
import { mapFactoryRecords } from "@/lib/mappers/factory-records";
import { groupLots, type LotReadRow } from "@/lib/mappers/lot";
import { type SaleBookingReadRow, toSaleBookingOne } from "@/lib/mappers/sale-booking";
import { groupSawingJobs, type SawingReadRow } from "@/lib/mappers/sawing";
import { canEditBooking } from "@/lib/sales/sale-bookings";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { FactoryEditRow, FactoryWriteIds } from "@/types/factory-edit-record";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { SaleBooking as ClientSaleBooking } from "@/types/sale-booking";
import type { SaleBookingFormContext } from "@/types/sale-bookings";

const BOOKING_NUMBER = /^[1-9]\d*$/;
const LOT_NUMBERS = /^[1-9]\d*(,[1-9]\d*)*$/;
const MAX_LOT_NUMBERS = 200;

/**
 * The bounded read's body: the booking's own row, the draft's lots, their member slabs and the next
 * reference. The candidate list and the customers left the read (the picker pages the lots, and the
 * workspace serves the customers).
 */
const bodySchema = z.object({
  booking: z.record(z.string(), z.unknown()).nullable(),
  booking_number: z.number().int().nullable(),
  lots: z.array(z.record(z.string(), z.unknown())),
  next_reference: z.string().nullable(),
  sawing: z.array(z.record(z.string(), z.unknown())),
});

/** The reservation flags every member slab carries. */
const reservedSchema = z.object({
  sawing: z.array(
    z.object({
      slabs: z.array(z.object({ code: z.string(), reserved: z.boolean() })),
    })
  ),
});

/** The uuids the rows carry, beside the codes the draft names: the write payloads' own ids. */
const writeIdsSchema = z.object({
  lots: z.array(z.object({ lot_id: z.string(), lot_number: z.number().int().positive() })),
  sawing: z.array(
    z.object({ slabs: z.array(z.object({ code: z.string(), slab_id: z.string() })) })
  ),
});

type FormContextBody = z.infer<typeof bodySchema>;

/** The lot and slab codes the form's rows name and their uuids. */
function formWriteIds(data: FormContextBody): FactoryWriteIds | null {
  const parsed = writeIdsSchema.safeParse({ lots: data.lots, sawing: data.sawing });
  if (!parsed.success) return null;
  return {
    lots: parsed.data.lots.map((lot) => ({ code: `LOT-${lot.lot_number}`, id: lot.lot_id })),
    slabs: parsed.data.sawing.flatMap((job) =>
      job.slabs.map((slab) => ({ code: slab.code, id: slab.slab_id }))
    ),
  };
}

/** The slab codes another active booking reserves, in the read's own order. */
function reservedSlabCodes(data: FormContextBody): string[] | null {
  const parsed = reservedSchema.safeParse({ sawing: data.sawing });
  if (!parsed.success) return null;
  return parsed.data.sawing.flatMap((job) =>
    job.slabs.filter((slab) => slab.reserved).map((slab) => slab.code)
  );
}

/**
 * The edit row of the booking the read was for: the server uuid and revision a save or a dispatch
 * addresses, and whether the booking may be written at all. A create has none.
 */
function bookingEditRow(
  requested: string | null,
  booking: ClientSaleBooking | null,
  row: SaleBookingReadRow | null
): FactoryEditRow | undefined {
  if (requested === null || booking === null || row === null) return undefined;
  return {
    canEdit: canEditBooking(booking),
    reference: requested,
    target: { expectedVersion: row.revision, recordId: row.booking_id },
  };
}

type FormAnswer =
  | { kind: "missing" }
  | {
      context: FactoryFormContext;
      kind: "ok";
      booking: ClientSaleBooking | null;
      reservedSlabIds: string[];
      writeIds: FactoryWriteIds;
    }
  | { kind: "unusable"; message: string };

/** The read's rows as the form's answer. */
function formAnswer(data: FormContextBody): FormAnswer {
  const writeIds = formWriteIds(data);
  const reservedSlabIds = reservedSlabCodes(data);
  if (writeIds === null || reservedSlabIds === null) {
    return { kind: "unusable", message: "get_sale_booking_form_context returned rows without ids" };
  }
  const { lots } = groupLots(data.lots as unknown as LotReadRow[]);
  const { jobs } = groupSawingJobs(data.sawing as unknown as SawingReadRow[]);
  const row = data.booking as unknown as SaleBookingReadRow | null;
  const requested = data.booking_number === null ? null : `BKG-${data.booking_number}`;
  const source = row === null ? null : toSaleBookingOne(row);
  if (row !== null && source === null) {
    return {
      kind: "unusable",
      message: "get_sale_booking_form_context returned an unusable booking row",
    };
  }
  const maps = mapFactoryRecords(
    [],
    [],
    [],
    jobs,
    [],
    lots,
    [],
    source === null ? [] : [source],
    []
  );
  const booking =
    requested === null
      ? null
      : (maps.allRecords.bookings.find((item) => item.id === requested) ?? null);
  if (requested !== null && booking === null) return { kind: "missing" };

  const edit = bookingEditRow(requested, booking, row);
  return {
    booking,
    context: {
      ...(edit === undefined ? {} : { edit }),
      nextReference: data.next_reference ?? undefined,
      records: formRecords({
        lots: maps.allRecords.lots,
        slabs: maps.allRecords.slabs,
      }),
    },
    kind: "ok",
    reservedSlabIds,
    writeIds,
  };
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

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

interface FormContextParams {
  bookingNumber: number | null;
  lotNumbers: number[];
}

/** The strict parameter allowlist: `booking` and `lots` once each. */
function parseBookingFormParams(params: URLSearchParams): FormContextParams | null {
  if (
    [...params.keys()].some((key) => !["booking", "lots"].includes(key)) ||
    params.getAll("booking").length > 1 ||
    params.getAll("lots").length > 1
  ) {
    return null;
  }

  const bookingText = params.get("booking");
  if (
    bookingText !== null &&
    !(BOOKING_NUMBER.test(bookingText) && Number.isSafeInteger(Number(bookingText)))
  ) {
    return null;
  }

  const lotsText = params.get("lots");
  const lotNumbers: number[] = [];
  if (lotsText !== null) {
    if (!LOT_NUMBERS.test(lotsText)) return null;
    for (const value of lotsText.split(",")) {
      const lotNumber = Number(value);
      if (!Number.isSafeInteger(lotNumber)) return null;
      lotNumbers.push(lotNumber);
    }
    if (lotNumbers.length > MAX_LOT_NUMBERS) return null;
  }

  return {
    bookingNumber: bookingText === null ? null : Number(bookingText),
    lotNumbers,
  };
}

/**
 * The booking form's bounded read: the booking being edited, its own lots and the draft's lots with
 * their member slabs (each slab carrying the reservation flag), and the next reference. The rows are
 * the list reads' own shapes, so the client mappers produce the same records as before.
 */
export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const params = parseBookingFormParams(new URL(request.url).searchParams);
  if (params === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid booking form parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_sale_booking_form_context", {
      p_booking_number: params.bookingNumber,
      p_lot_numbers: params.lotNumbers,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    return logDatabaseFailure(noStore(saleBookingRpcError(error.code, error.message, "get")), {
      error,
      method: request.method,
      route: "/api/sale-bookings/form-context",
      userId: authorization.session.userId,
    });
  }
  // The RPC returns null for an unknown booking rather than raising.
  if (data === null) return noStore(saleBookingNotFoundError());

  const body = bodySchema.safeParse(data);
  if (!body.success) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("get")), {
      error: { message: "get_sale_booking_form_context returned no usable body" },
      method: request.method,
      route: "/api/sale-bookings/form-context",
      userId: authorization.session.userId,
    });
  }

  const answer = formAnswer(body.data);
  if (answer.kind === "unusable") {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("get")), {
      error: { message: answer.message },
      method: request.method,
      route: "/api/sale-bookings/form-context",
      userId: authorization.session.userId,
    });
  }
  if (answer.kind === "missing") return noStore(saleBookingNotFoundError());

  const answerBody: SaleBookingFormContext = {
    booking: answer.booking,
    context: answer.context,
    reservedSlabIds: answer.reservedSlabIds,
    writeIds: answer.writeIds,
  };
  return noStore(createSuccessResponse(answerBody));
}
