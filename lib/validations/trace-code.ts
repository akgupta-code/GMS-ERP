import { z } from "zod";

/**
 * A record code as the trace routes and the trace URL accept it: a letter or digit, then letters,
 * digits, `/`, `.`, `_` or `-`. The block and lot codes are subsets; their lookups answer "not found"
 * for any other text, so one pattern serves every trace route.
 */
export const TRACE_RECORD_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/._-]*$/;

export const traceRecordCodeSchema = z.string().max(200).regex(TRACE_RECORD_CODE_PATTERN);
