import { z } from "zod";
import { TRACE_PATH } from "@/constants/erp-navigation";

/** An app path on this origin: a single leading slash, no backslash, no scheme or host. */
export function isInternalPath(value: string): boolean {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return false;
  return new URL(value, "https://erp.invalid").origin === "https://erp.invalid";
}

/** The page a form returns to. An external or malformed value is dropped, not rejected. */
export const returnPathSchema = z.string().refine(isInternalPath).optional().catch(undefined);

/**
 * The trace page an edit returns to: the trace's own path with its query, nothing else. Any other
 * page, an absolute URL or a `//` path is dropped, so an edit cannot send the user elsewhere.
 */
export const traceReturnPathSchema = z
  .string()
  .refine(
    (value) =>
      isInternalPath(value) && new URL(value, "https://erp.invalid").pathname === TRACE_PATH
  )
  .optional()
  .catch(undefined);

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
  z.object({ action: z.literal("edit"), from: traceReturnPathSchema, id: z.string().min(1) }),
]);

export type WorkspaceEntry = z.infer<typeof workspaceEntrySchema>;
