import type { MasterRecord } from "@/lib/masters/master-data";
import type { ProcessingLine, ProcessingLineInput } from "@/types/processing-line";

/** Server processing line → the record shape the shared master UI edits. */
export function processingLineToMasterRecord(line: ProcessingLine): MasterRecord {
  return {
    id: line.id,
    values: { name: line.name },
  };
}

export function masterRecordToProcessingLineInput(
  record: MasterRecord,
  existing: ProcessingLine | undefined
): ProcessingLineInput {
  return {
    expectedVersion: existing?.version ?? null,
    name: record.values.name,
  };
}
