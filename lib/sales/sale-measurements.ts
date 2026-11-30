import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { roundTo } from "@/utils/exact-decimal";

/**
 * A stored sale area as text: rounded to 2 places by SQL's `round(numeric, 2)` (half away from
 * zero) and always shown with two decimals. The sign is applied after rounding so a tiny negative
 * area keeps `toFixed`'s `-0.00` text. Text that is not a finite number is returned unchanged.
 */
function roundSaleArea(value: string | undefined): string {
  const text = value ?? "";
  const area = Number(text);
  if (!(text.trim() && Number.isFinite(area))) {
    return text;
  }
  return `${area < 0 ? "-" : ""}${roundTo(Math.abs(area), 2).toFixed(2)}`;
}

export function prepareSaleMeasurements(draft: FactoryDraft): FactoryDraft {
  return {
    ...draft,
    lines: draft.lines.map((line) => ({
      ...line,
      values: {
        ...line.values,
        actual: roundSaleArea(line.values.actual),
        billed: roundSaleArea(line.values.billed),
      },
    })),
  };
}
