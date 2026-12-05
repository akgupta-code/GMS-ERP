import { z } from "zod";

/**
 * The customer and lot a new booking route opens with. Each id is capped at 64 characters, far above
 * a stored customer or lot id; a longer value is dropped, so the picker is shown again.
 */
const bookingStartSchema = z.object({
  customerId: z.string().min(1).max(64).optional().catch(undefined),
  lotId: z.string().min(1).max(64).optional().catch(undefined),
});

/** The start a booking route's query names; an invalid value is dropped, never rejected. */
export function parseBookingStart(query: string): { customerId?: string; lotId?: string } {
  const parsed = bookingStartSchema.safeParse(Object.fromEntries(new URLSearchParams(query)));
  return parsed.success ? parsed.data : {};
}
