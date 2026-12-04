import { z } from "zod";

/** A browser push endpoint is an HTTPS URL; 2,048 characters is Chrome's practical upper bound. */
const pushEndpointSchema = z
  .url()
  .max(2048)
  .refine((value) => new URL(value).protocol === "https:", {
    message: "A push endpoint must use HTTPS.",
  });

const pushKeySchema = z.string().min(1).max(256);

/**
 * A device's switches. Omitted values keep the row's current flag on an existing endpoint, and take
 * the column default (on) on a new one.
 */
const pushAlertFlagsSchema = {
  approvalAlerts: z.boolean().optional(),
  daybookAlerts: z.boolean().optional(),
};

export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
  keys: z.object({
    auth: pushKeySchema,
    p256dh: pushKeySchema,
  }),
  ...pushAlertFlagsSchema,
});

export const pushSubscriptionDeleteSchema = z.object({
  endpoint: pushEndpointSchema,
});

/** The `GET` query: which device's switches to read. */
export const pushSubscriptionLookupSchema = z.strictObject({
  endpoint: pushEndpointSchema,
});

/** The `PATCH` body: one or both switches for this device. */
export const pushSubscriptionAlertsSchema = z
  .strictObject({
    approvalAlerts: z.boolean().optional(),
    daybookAlerts: z.boolean().optional(),
    endpoint: pushEndpointSchema,
  })
  .refine((value) => value.approvalAlerts !== undefined || value.daybookAlerts !== undefined, {
    message: "Choose a notification to change.",
  });

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
export type PushSubscriptionAlertsInput = z.infer<typeof pushSubscriptionAlertsSchema>;
