import { z } from "zod";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function validContractorDate(value: string): boolean {
  if (!datePattern.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export const contractorMasterDraftSchema = z.object({
  name: z.string().refine((value) => Boolean(value.trim())),
  rate: z
    .string()
    .refine((value) => Boolean(value) && Number.isFinite(Number(value)) && Number(value) > 0),
  startDate: z.string().min(1),
});
