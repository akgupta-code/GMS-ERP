import { z } from "zod";

/** The optimistic-concurrency version each master record update must echo back. */
export const versionSchema = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
