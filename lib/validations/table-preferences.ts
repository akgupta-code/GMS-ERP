import { z } from "zod";
import { TABLE_COLUMN_STORAGE_VERSION } from "@/constants/table-columns";

export const tablePreferencesSchema = z.object({
  hidden: z.array(z.string()),
  order: z.array(z.string()),
  version: z.literal(TABLE_COLUMN_STORAGE_VERSION),
});
