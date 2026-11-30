import type { MasterCategory, MasterRecord } from "@/lib/masters/master-data";

export interface MasterFormInput {
  category: MasterCategory;
  /** Display text for a fixed source field, so a preset id still reads as its name. */
  fixedLabels?: Record<string, string>;
  fixedValues?: Record<string, string>;
  onCancel: () => void;
  onCreateDependency?: (
    category: MasterCategory,
    onCreated: (record: MasterRecord) => void
  ) => void;
  onSave: (record: MasterRecord) => void;
  record?: MasterRecord;
}
