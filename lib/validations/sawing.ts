import { z } from "zod";

// Missing axes are retained for legacy jobs; their interpretation remains in domain code.
export const sawingCutAxisSchema = z
  .object({ cutAxis: z.enum(["width", "height"]).optional() })
  .refine((values) => !Object.hasOwn(values, "cutAxis") || values.cutAxis !== undefined);
