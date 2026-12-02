import {
  EyeIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RulerIcon,
  Trash2Icon,
  WorkflowIcon,
} from "lucide-react";
import Link from "next/link";
import { type MouseEvent, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TRACE_PATH } from "@/constants/erp-navigation";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { resolveRecordRowFlags } from "@/lib/factory/record-rows";
import type { RecordSection } from "@/lib/factory/record-sections";
import { type AccessRole, canDeleteRecord } from "@/lib/shell/access";

interface RecordRowActionsProps {
  onDelete?: (record: FactoryRecord) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  onStartMeasurement?: (record: FactoryRecord) => void;
  record: FactoryRecord;
  role: AccessRole;
  section: RecordSection;
}

/** The Trace item is a link inside the menu; its click must not reach the row's own handler. */
function stopRowClick(event: MouseEvent<HTMLAnchorElement>) {
  event.stopPropagation();
}

export function RecordRowActions({
  onDelete,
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
  const removeRecord = useCallback(() => onDelete?.(record), [onDelete, record]);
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
          {section === "blocks" && (
            <DropdownMenuItem
              render={
                <Link
                  href={`${TRACE_PATH}?block=${encodeURIComponent(record.id)}`}
                  onClick={stopRowClick}
                />
              }
            >
              <WorkflowIcon aria-hidden="true" />
              Trace block
            </DropdownMenuItem>
          )}
          {section === "lots" && (
            <DropdownMenuItem
              render={
                <Link
                  href={`${TRACE_PATH}?lot=${encodeURIComponent(record.id)}`}
                  onClick={stopRowClick}
                />
              }
            >
              <WorkflowIcon aria-hidden="true" />
              Trace lot
            </DropdownMenuItem>
          )}
          {flags.canEdit === true && (
            <DropdownMenuItem data-record={record.id} onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
              Edit record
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
