import { z } from "zod";
import { CUBIC_CENTIMETRES_PER_CUBIC_METRE } from "@/constants/measurements";

const dimension = z
  .string()
  .refine((value) => value.trim().length > 0 && Number.isFinite(Number(value)) && Number(value) > 0)
  .transform(Number);

// Centimetre inputs are normalized only for this validation.
export const positiveCentimetreDimensionsSchema = z
  .object({ height: dimension, length: dimension, width: dimension })
  .refine((values) => {
    const volume =
      (values.length * values.width * values.height) / CUBIC_CENTIMETRES_PER_CUBIC_METRE;
    return Number.isFinite(volume) && volume > 0;
  });
