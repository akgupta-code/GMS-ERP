import type { ProcessingLine, ProcessingLineUsage } from "@/types/processing-line";

export interface ProcessingLineRow {
  name: string;
  processing_line_id: string;
  used: boolean;
  version: number;
}

export function mapProcessingLine(
  row: ProcessingLineRow,
  usage: ProcessingLineUsage = { used: row.used }
): ProcessingLine {
  return {
    id: row.processing_line_id,
    name: row.name,
    usage,
    version: row.version,
  };
}
