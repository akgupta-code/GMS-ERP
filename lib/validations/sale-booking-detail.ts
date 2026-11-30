import { z } from "zod";

/** The shared shapes `get_sale_booking_detail` and `get_sale_detail` return. */

export const saleBookingDetailSummarySchema = z.object({
  actual_sqft: z.number(),
  allowance: z.number().nullable(),
  average_rate: z.number().nullable(),
  billed_sqft: z.number(),
  chargeable_sqft: z.number(),
  priced: z.boolean(),
  sale_value: z.number().nullable(),
  slab_count: z.number().int().nonnegative(),
});

export const saleBookingDetailLotSchema = z.object({
  billed_sqft: z.number(),
  lot_name: z.string(),
  lot_number: z.number().int().positive(),
  prices: z.array(z.string()),
  revenue: z.number().nullable(),
  slab_count: z.number().int().nonnegative(),
});

export const saleBookingDetailRowSchema = z.object({
  actual_height: z.string(),
  actual_length: z.string(),
  actual_sqft: z.number(),
  billed_height: z.string(),
  billed_length: z.string(),
  billed_sqft: z.number(),
  lot_number: z.number().int().positive(),
  slab_code: z.string(),
});

export const saleBookingDetailDispatchSchema = z.object({
  billed_sqft: z.number(),
  dispatch_number: z.string(),
  dispatched_on: z.string(),
  revenue: z.number().nullable(),
  rows: z.array(saleBookingDetailRowSchema),
  slab_count: z.number().int().nonnegative(),
});

export const saleBookingDetailSchema = z.object({
  booked_on: z.string(),
  booking_id: z.uuid(),
  booking_number: z.number().int().positive(),
  cancelled_at: z.string().nullable(),
  customer_name: z.string(),
  dispatch_count: z.number().int().nonnegative(),
  dispatches: z.array(saleBookingDetailDispatchSchema),
  history: z.array(
    z.object({
      approved_at: z.string(),
      approved_by_role: z.enum(["admin", "employee"]),
      revision: z.number().int().positive(),
    })
  ),
  notes: z.string(),
  pending_change: z
    .object({
      added: z.array(z.string()),
      booked_on: z.string(),
      booked_on_current: z.string(),
      current: saleBookingDetailSummarySchema,
      customer_name: z.string(),
      customer_name_current: z.string(),
      lots: z.array(saleBookingDetailLotSchema),
      notes: z.string(),
      notes_current: z.string(),
      proposed: saleBookingDetailSummarySchema,
      remeasured: z.array(z.string()),
      removed: z.array(z.string()),
      repriced: z.array(
        z.object({
          current_rate: z.string().nullable(),
          lot_name: z.string(),
          lot_number: z.number().int().positive(),
          proposed_rate: z.string().nullable(),
        })
      ),
      requested_at: z.string(),
      requested_by_role: z.enum(["admin", "employee"]),
      rows: z.array(saleBookingDetailRowSchema),
    })
    .nullable(),
  pending_dispatch: z
    .object({
      lots: z.array(saleBookingDetailLotSchema),
      requested_at: z.string(),
      requested_by_me: z.boolean(),
      rows: z.array(saleBookingDetailRowSchema),
      summary: saleBookingDetailSummarySchema,
    })
    .nullable(),
  progress: z.object({
    actual_sqft: z.number(),
    allowance: z.number().nullable(),
    average_rate: z.number().nullable(),
    billed_sqft: z.number(),
    chargeable_sqft: z.number(),
    dispatched_slabs: z.number().int().nonnegative(),
    dispatched_value: z.number().nullable(),
    priced: z.boolean(),
    released_slabs: z.number().int().nonnegative(),
    remaining_actual_sqft: z.number(),
    remaining_billed_sqft: z.number(),
    remaining_priced: z.boolean(),
    remaining_slabs: z.number().int().nonnegative(),
    remaining_value: z.number().nullable(),
    sale_value: z.number().nullable(),
    total_slabs: z.number().int().nonnegative(),
  }),
  readiness: z.object({ can_dispatch: z.boolean(), label: z.string() }),
  record_status: z.enum([
    "Booked",
    "Partially dispatched",
    "Awaiting approval",
    "Cancelled",
    "Dispatched",
  ]),
  remaining: z.object({
    lots: z.array(saleBookingDetailLotSchema),
    rows: z.array(saleBookingDetailRowSchema),
  }),
  revision: z.number().int().positive(),
  sale_number: z.number().int().positive().nullable(),
  status: z.string(),
});

export const saleDetailSchema = z.object({
  actual_sqft: z.number(),
  allocated_cost: z.number().nullable(),
  allowance: z.number().nullable(),
  average_rate: z.number().nullable(),
  billed_sqft: z.number(),
  booking_number: z.number().int().positive(),
  chargeable_sqft: z.number(),
  customer_name: z.string(),
  difference: z.number(),
  dispatches: z.array(saleBookingDetailDispatchSchema),
  lot_totals: z.array(saleBookingDetailLotSchema),
  lots: z.array(
    z.object({
      lot_name: z.string(),
      lot_number: z.number().int().positive(),
    })
  ),
  net: z.number().nullable(),
  notes: z.string(),
  rows: z.array(saleBookingDetailRowSchema),
  sale_id: z.uuid(),
  sale_number: z.number().int().positive(),
  sale_value: z.number().nullable(),
  slab_count: z.number().int().nonnegative(),
  sold_on: z.string(),
});
