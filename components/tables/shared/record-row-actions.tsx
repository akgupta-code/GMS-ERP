import { EyeIcon, MoreHorizontalIcon, PencilIcon, RulerIcon, Trash2Icon } from "lucide-react";
import { type MouseEvent, useCallback } from "react";
import { TraceSectionMenuItem } from "@/components/tables/shared/trace-row-menu-item";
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
import { type AccessRole, canDeleteRecord } from "@/lib/shell/access";

interface RecordRowActionsProps {
  onDelete?: (record: FactoryRecord) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  /** Starts the record's edit read when the menu opens; called only for a row that can be edited. */
  onPrefetchEdit?: (reference: string) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  onStartMeasurement?: (record: FactoryRecord) => void;
  record: FactoryRecord;
  role: AccessRole;
  section: RecordSection;
}

export function RecordRowActions({
  onDelete,
  onEdit,
  onPrefetchEdit,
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
  const removeRecord = useCallback(() => onDelete?.(record), [onDelete, record]);
  const flags = resolveRecordRowFlags({ record, role, section });
  const { canEdit } = flags;
  const openMenu = useCallback(
    (open: boolean) => {
      if (open && canEdit) onPrefetchEdit?.(record.id);
    },
    [canEdit, onPrefetchEdit, record.id]
  );
  return (
    <DropdownMenu onOpenChange={openMenu}>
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
          <TraceSectionMenuItem code={record.id} section={section} />
          {flags.canEdit === true && (
            <DropdownMenuItem data-record={record.id} onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
              {section === "blocks" ? "Edit purchase" : "Edit record"}
            </DropdownMenuItem>
          )}
          {onDelete && flags.canDelete === true && canDeleteRecord(role) && (
            <DropdownMenuItem data-record={record.id} onClick={removeRecord} variant="destructive">
              <Trash2Icon aria-hidden="true" />
              Delete record
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
