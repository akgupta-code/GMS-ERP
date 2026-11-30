import { z } from "zod";

/** A browser push endpoint is an HTTPS URL; 2,048 characters is Chrome's practical upper bound. */
const pushEndpointSchema = z
  .url()
  .max(2048)
  .refine((value) => new URL(value).protocol === "https:", {
    message: "A push endpoint must use HTTPS.",
  });

const pushKeySchema = z.string().min(1).max(256);

export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
  keys: z.object({
    auth: pushKeySchema,
    p256dh: pushKeySchema,
  }),
});

export const pushSubscriptionDeleteSchema = z.object({
  endpoint: pushEndpointSchema,
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
