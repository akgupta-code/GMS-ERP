import type { FactoryRecord, FactorySectionId } from "@/lib/factory/data";

export interface RecordDetailsInput {
  onEdit: () => void;
  onMoveSlabs?: (record: FactoryRecord) => void;
  onStartMeasurement?: (record: FactoryRecord) => void;
  record?: FactoryRecord;
  /**
   * The record's code when the sheet opens without its table row (`?action=details&id=...`). The
   * sheet paints its header from it and reads the detail; without a row every value is a skeleton.
   */
  reference?: string;
  section: FactorySectionId;
}
