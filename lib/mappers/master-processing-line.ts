import type { MasterRecord } from "@/lib/masters/master-data";
import type { ProcessingLine, ProcessingLineInput } from "@/types/processing-line";

/** Server processing line → the record shape the shared master UI edits. */
export function processingLineToMasterRecord(line: ProcessingLine): MasterRecord {
  return {
    id: line.id,
    used: line.usage.used,
    values: { name: line.name },
    version: line.version,
  };
}

export function masterRecordToProcessingLineInput(
  record: MasterRecord,
  original?: MasterRecord
): ProcessingLineInput {
  return {
    expectedVersion: original?.version ?? null,
    name: record.values.name,
  };
}
