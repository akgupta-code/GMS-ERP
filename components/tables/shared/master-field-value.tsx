import {
  formatMasterRateAmount,
  type MasterField,
  type MasterRecord,
  masterFieldText,
} from "@/lib/masters/master-data";
import { formatDisplayDate } from "@/utils/format-date";

interface MasterFieldValueProps {
  field: MasterField;
  record: MasterRecord;
}

/**
 * A master field's text. A rate also shows the next scheduled rate beneath it, e.g.
 * "₹65 from 12 Dec 2026", when the record carries one.
 */
export function MasterFieldValue({ field, record }: MasterFieldValueProps) {
  const upcoming = field.rate ? record.upcoming : undefined;
  if (upcoming === undefined) {
    return <>{masterFieldText(field, record)}</>;
  }
  return (
    <>
      <span className="block">{masterFieldText(field, record)}</span>
      <span className="block text-muted-foreground text-xs tabular-nums">
        {formatMasterRateAmount(upcoming.rate)} from {formatDisplayDate(upcoming.effectiveOn)}
      </span>
    </>
  );
}
