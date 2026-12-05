import { z } from "zod";
import { PROCESSING_STAGES } from "@/constants/consumables";

/**
 * The block and stage a processing log opens with, from the overview's Log action. Both are needed:
 * a missing or unknown value opens a plain new form. The block code is capped at 64 characters, far
 * above any stored block code, so a longer value is treated as invalid.
 */
export const processingStartSchema = z.object({
  block: z.string().min(1).max(64),
  stage: z.enum(PROCESSING_STAGES),
});

export type ProcessingStartRoute = z.infer<typeof processingStartSchema>;

/** The start a new log's query names, or null when it names none or names an invalid one. */
export function parseProcessingStart(query: string): ProcessingStartRoute | null {
  const parsed = processingStartSchema.safeParse(Object.fromEntries(new URLSearchParams(query)));
  return parsed.success ? parsed.data : null;
}
