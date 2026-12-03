import { z } from "zod";

/** An app path on this origin: a single leading slash, no backslash, no scheme or host. */
export function isInternalPath(value: string): boolean {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return false;
  return new URL(value, "https://erp.invalid").origin === "https://erp.invalid";
}

/** The page a form returns to. An external or malformed value is dropped, not rejected. */
const returnPathSchema = z.string().refine(isInternalPath).optional().catch(undefined);

export const workspaceEntrySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("new"), from: returnPathSchema }),
  z.object({
    action: z.literal("booking"),
    customerId: z.string().min(1),
    from: returnPathSchema,
    lotId: z.string().min(1).optional(),
  }),
  z.object({ action: z.literal("details"), from: returnPathSchema, id: z.string().min(1) }),
  z.object({ action: z.literal("resume"), from: returnPathSchema, id: z.string().min(1) }),
]);

export type WorkspaceEntry = z.infer<typeof workspaceEntrySchema>;
