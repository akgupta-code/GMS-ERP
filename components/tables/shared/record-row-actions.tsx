import { EyeIcon, MoreHorizontalIcon, PencilIcon, RulerIcon } from "lucide-react";
import { type MouseEvent, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { resolveRecordRowFlags } from "@/lib/factory/record-rows";
import type { RecordSection } from "@/lib/factory/record-sections";
import type { AccessRole } from "@/lib/shell/access";

interface RecordRowActionsProps {
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  onStartMeasurement?: (record: FactoryRecord) => void;
  record: FactoryRecord;
  role: AccessRole;
  section: RecordSection;
}

export function RecordRowActions({
  onEdit,
  onSelect,
  onStartMeasurement,
  record,
  role,
  section,
}: RecordRowActionsProps) {
  const startMeasurement = useCallback(
    () => onStartMeasurement?.(record),
    [onStartMeasurement, record]
  );
  const flags = resolveRecordRowFlags({ record, role, section });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`Actions for ${formatFactoryCode(record.id)}`}
            size="icon-sm"
            variant="ghost"
          />
        }
      >
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          {section === "lots" && flags.canStartMeasurement && onStartMeasurement && (
            <DropdownMenuItem onClick={startMeasurement}>
              <RulerIcon aria-hidden="true" />
              Start measurement
            </DropdownMenuItem>
          )}
          <DropdownMenuItem data-record={record.id} onClick={onSelect}>
            <EyeIcon aria-hidden="true" />
            View record
          </DropdownMenuItem>
          {flags.canEdit === true && (
            <DropdownMenuItem data-record={record.id} onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
              Edit record
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
