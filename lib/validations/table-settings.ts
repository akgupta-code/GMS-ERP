import { z } from "zod";
import { TABLE_SETTINGS_STORAGE_VERSION } from "@/constants/table-settings";
import { PAGE_SIZE_OPTIONS, type PageSize } from "@/lib/factory/data";

export const tablePageSizeSchema = z.custom<PageSize>((value) =>
  PAGE_SIZE_OPTIONS.some((option) => option === value)
);

export const tableSettingsSchema = z.object({
  pageSize: tablePageSizeSchema,
  version: z.literal(TABLE_SETTINGS_STORAGE_VERSION),
});
