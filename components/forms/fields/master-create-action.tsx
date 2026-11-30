"use client";

import { PlusIcon } from "lucide-react";
import { type ComponentProps, useCallback, useRef, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { MasterRecordSheet } from "@/components/sheets/master-record-sheet";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { type MasterCategory, type MasterRecord, masterConfig } from "@/lib/masters/master-data";

interface MasterCreateActionProps {
  category: MasterCategory;
  finalFocus?: ComponentProps<typeof MasterRecordSheet>["finalFocus"];
  fixedValues?: Record<string, string>;
  hidden?: boolean;
  label?: string;
  onCreated?: (record: MasterRecord) => void;
  records: FactoryRecords;
}

export function MasterCreateAction({
  category,
  finalFocus,
  fixedValues,
  hidden,
  label,
  onCreated,
  records,
}: MasterCreateActionProps) {
  const { role } = useRole();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const create = useCallback(() => {
    if (role === "admin") {
      setOpen(true);
    }
  }, [role]);
  const save = useCallback(
    (record: MasterRecord) => {
      if (role !== "admin") {
        return;
      }
      onCreated?.(record);
      setOpen(false);
      toast.add({ title: `${masterConfig[category].singular} added`, type: "success" });
    },
    [category, onCreated, role]
  );
  if (role !== "admin") {
    return null;
  }
  return (
    <>
      <Button
        aria-expanded={open}
        aria-haspopup="dialog"
        className={hidden ? "hidden" : undefined}
        hidden={hidden}
        onClick={create}
        ref={triggerRef}
        size="xs"
        type="button"
        variant="ghost"
      >
        <PlusIcon data-icon="inline-start" />
        {label ?? `New ${masterConfig[category].singular}`}
      </Button>
      <MasterRecordSheet
        allowDependencyCreation={false}
        category={category}
        finalFocus={finalFocus ?? triggerRef}
        fixedValues={fixedValues}
        onOpenChange={setOpen}
        onSave={save}
        open={open}
        records={records}
      />
    </>
  );
}
