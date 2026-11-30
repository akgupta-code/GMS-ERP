import { z } from "zod";

export const workspaceEntrySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("new") }),
  z.object({
    action: z.literal("booking"),
    customerId: z.string().min(1),
    lotId: z.string().min(1).optional(),
  }),
  z.object({ action: z.literal("details"), id: z.string().min(1) }),
  z.object({ action: z.literal("resume"), id: z.string().min(1) }),
]);

export type WorkspaceEntry = z.infer<typeof workspaceEntrySchema>;
