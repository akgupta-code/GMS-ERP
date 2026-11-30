import type { FactoryRecord, FactorySectionId } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { MasterData } from "@/lib/masters/master-data";
import type { AccessRole } from "@/lib/shell/access";
import { describeOperationLine } from "@/utils/record-details";

interface RecordOperationLinesProps {
  heading: string;
  master: MasterData;
  record: FactoryRecord;
  role: AccessRole;
  section: FactorySectionId;
}

export function RecordOperationLines({
  heading,
  master,
  record,
  role,
  section,
}: RecordOperationLinesProps) {
  if (!record.operation || record.operation.lines.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      <h4 className="font-semibold">{heading}</h4>
      {record.operation.lines.map((line) => (
        <div className="flex flex-col gap-2 border p-3 text-xs" key={line.id}>
          <span className="break-all font-mono">{formatFactoryCode(line.id)}</span>
          <span>{describeOperationLine(section, line, role, master)}</span>
        </div>
      ))}
    </div>
  );
}
