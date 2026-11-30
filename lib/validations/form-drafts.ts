import { z } from "zod";
import { FORM_DRAFT_STORAGE_VERSION } from "@/constants/form-drafts";
import { factorySections } from "@/lib/factory/data";
import { factoryDraftSchema } from "@/lib/validations/factory-draft";

const formDraftSchema = z.object({
  baseRevision: z.number().int().positive().optional(),
  draft: factoryDraftSchema,
  id: z.string(),
  role: z.enum(["admin", "employee"]),
  section: z.enum([...factorySections, "bookings", "dispatches"]),
  sourceId: z.string().optional(),
  sourceSnapshot: z.string().optional(),
  updatedAt: z.iso.datetime(),
});

export type FormDraftEntry = z.infer<typeof formDraftSchema>;
export type FormDraftSection = FormDraftEntry["section"];

export const formDraftStorageSchema = z.object({
  entries: z.array(formDraftSchema),
  version: z.literal(FORM_DRAFT_STORAGE_VERSION),
});
