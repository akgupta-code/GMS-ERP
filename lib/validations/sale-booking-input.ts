import { z } from "zod";

// The booking form owns the field controls and the first message for every value,
// so the server accepts the values the form can produce (a blank date, a missing customer, a price the
// role cannot write) and lets the database report its message in its own order. Only the
// payload shape and the identity fields are enforced here. `strictObject` rejects every derived value
// (area, total, revenue, cost, reference) because the server derives them.
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

// `int4` on the database side, so a larger revision would fail as a server error.
const REVISION_MAX = 2_147_483_647;
const revision = z.number().int().positive().max(REVISION_MAX);

// Inches as text or a number; the client converts centimetres before it sends.
const dimension = z.union([z.string(), z.number()]).nullable();

const line = z.strictObject({
  actualHeight: dimension,
  actualLength: dimension,
  billedHeight: dimension,
  billedLength: dimension,
  lotId: uuid,
  slabId: uuid,
});

const saleBookingDraftSchema = z.strictObject({
  bookedOn: z.string(),
  customerId: z.string().nullable(),
  lines: z.array(line),
  lotIds: z.array(uuid),
  // Administrator only. The database ignores it for an employee, so an employee's value is accepted.
  lotPrices: z.record(z.string(), z.union([z.string(), z.number()]).nullable()).default({}),
  measurementUnit: z.enum(["in", "cm"]),
  notes: z.string(),
  selectedSlabIds: z.array(uuid),
});

export type SaleBookingDraftInput = z.infer<typeof saleBookingDraftSchema>;

export const saleBookingCreateSchema = saleBookingDraftSchema.extend({
  requestId: uuid,
});

export type SaleBookingCreateInput = z.infer<typeof saleBookingCreateSchema>;

export const saleBookingSaveSchema = saleBookingDraftSchema.extend({
  expectedRevision: revision,
});

export type SaleBookingSaveInput = z.infer<typeof saleBookingSaveSchema>;

export const saleBookingReviewSchema = z.strictObject({
  approve: z.boolean(),
  expectedRevision: revision,
});

export type SaleBookingReviewInput = z.infer<typeof saleBookingReviewSchema>;

export const saleBookingCancelSchema = z.strictObject({
  expectedRevision: revision,
});

export type SaleBookingCancelInput = z.infer<typeof saleBookingCancelSchema>;

export const saleBookingDispatchSchema = z.strictObject({
  dispatchedOn: z.string(),
  expectedRevision: revision,
  requestId: uuid,
  slabIds: z.array(uuid),
});

export type SaleBookingDispatchInput = z.infer<typeof saleBookingDispatchSchema>;

/** An employee's dispatch: the requested load and its stable key. */
export const saleBookingDispatchRequestSchema = z.strictObject({
  expectedRevision: revision,
  requestId: uuid,
  slabIds: z.array(uuid),
});

export type SaleBookingDispatchRequestInput = z.infer<typeof saleBookingDispatchRequestSchema>;

export const saleBookingDispatchReviewSchema = z.strictObject({
  approve: z.boolean(),
  expectedRevision: revision,
});

export type SaleBookingDispatchReviewInput = z.infer<typeof saleBookingDispatchReviewSchema>;

export const saleBookingDispatchWithdrawSchema = z.strictObject({
  expectedRevision: revision,
});

export type SaleBookingDispatchWithdrawInput = z.infer<typeof saleBookingDispatchWithdrawSchema>;
