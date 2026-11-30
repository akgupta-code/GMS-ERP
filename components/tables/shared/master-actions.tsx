"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import type { MasterRecord } from "@/lib/masters/master-data";

interface MasterActionsProps {
  label: string;
  onDelete: (record: MasterRecord) => void;
  onEdit: (record: MasterRecord) => void;
  record: MasterRecord;
  used: boolean;
}

export function MasterActions({ record, used, label, onEdit, onDelete }: MasterActionsProps) {
  const editRecord = useCallback(() => onEdit(record), [onEdit, record]);
  const deleteRecord = useCallback(() => onDelete(record), [onDelete, record]);
  return (
    <div className="flex justify-end gap-1">
      <Button aria-label={`Edit ${label}`} onClick={editRecord} size="icon-sm" variant="ghost">
        <PencilIcon />
      </Button>
      <Button
        aria-label={`Delete ${label}`}
        disabled={used}
        onClick={deleteRecord}
        size="icon-sm"
        title={used ? "This record is in use" : `Delete ${label}`}
        variant="ghost"
      >
        <Trash2Icon />
      </Button>
    </div>
  );
}
