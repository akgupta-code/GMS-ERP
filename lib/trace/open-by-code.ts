import { recordModeConfig } from "@/lib/trace/modes";
import { traceRecordCodeSchema } from "@/lib/validations/trace-code";
import type { TraceRecordMode } from "@/types/trace";

export type TraceCodeResolution = { href: string; ok: true } | { message: string; ok: false };

const PREFIXED_CODE = /^(LOT|RCV|DRS|SAW|PRC|SCR|BKG|SAL)-(\d{1,18})$/i;
const LEADING_HASH = /^#/;
const SLAB_CODE = /-S\d+$/;

const PREFIX_KINDS: Record<string, TraceRecordMode> = {
  BKG: "booking",
  DRS: "dressing",
  LOT: "lot",
  PRC: "processing",
  RCV: "receipt",
  SAL: "sale",
  SAW: "sawing",
  SCR: "scrap",
};

const INVALID_CODE = "Enter a code such as LOT-5, RCV-12, SRG-1 or SRG-1/1-S2.";

/**
 * The trace address for a typed code: a prefixed record (`LOT-n`, `RCV-n`, …, any letter case), a
 * slab (a block code ending `-S<digits>`), or otherwise a block code, with an optional leading `#`.
 */
export function resolveTraceCode(input: string): TraceCodeResolution {
  const code = input.trim();
  const prefixed = code.replace(LEADING_HASH, "").match(PREFIXED_CODE);
  if (prefixed) {
    const [, prefix = "", digits = ""] = prefixed;
    const kind = PREFIX_KINDS[prefix.toUpperCase()];
    if (kind) {
      return {
        href: recordModeConfig(kind).href(`${prefix.toUpperCase()}-${digits}`),
        ok: true,
      };
    }
  }
  const parsed = traceRecordCodeSchema.safeParse(code);
  if (!parsed.success) return { message: INVALID_CODE, ok: false };
  const kind: TraceRecordMode = SLAB_CODE.test(parsed.data) ? "slab" : "block";
  return { href: recordModeConfig(kind).href(parsed.data), ok: true };
}
