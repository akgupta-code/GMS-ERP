import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { MasterCategory, MasterRecord } from "@/lib/masters/master-data";

export interface MasterFormInput {
  category: MasterCategory;
  fixedValues?: Record<string, string>;
  onCancel: () => void;
  onCreateDependency?: (
    category: MasterCategory,
    onCreated: (record: MasterRecord) => void
  ) => void;
  onSave: (record: MasterRecord) => void;
  record?: MasterRecord;
  records: FactoryRecords;
}
