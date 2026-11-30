import { z } from "zod";
export const dressingSavedCutRateSchema = z
  .string()
  .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0)
  .optional();
