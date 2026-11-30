import { Badge } from "@/components/ui/badge";
import { RECORD_STATUS_APPEARANCE } from "@/constants/record-status";
import type { RecordStatus } from "@/lib/factory/data";
import type { RecordSection } from "@/lib/factory/record-sections";

interface RecordStatusBadgeProps {
  section?: RecordSection;
  status: RecordStatus | undefined;
}

export function RecordStatusBadge({ section, status }: RecordStatusBadgeProps) {
  if (!status) {
    return null;
  }
  const { icon: Icon, variant } = RECORD_STATUS_APPEARANCE[status];
  return (
    <Badge variant={section === "slabs" && status === "Sold" ? "default" : variant}>
      <Icon aria-hidden="true" data-icon="inline-start" />
      {status}
    </Badge>
  );
}
