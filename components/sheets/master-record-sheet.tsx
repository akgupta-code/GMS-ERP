"use client";

import { type ComponentProps, useCallback, useRef, useState } from "react";
import { CustomerRecordForm } from "@/components/forms/main/customer-record-form";
import { ContractorMasterForm } from "@/components/forms/master/contractor-master-form";
import { MasterForm } from "@/components/forms/master/master-form";
import { useContractorData } from "@/components/providers/contractor-data-provider";
import { useRole } from "@/components/providers/role-provider";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { type MasterCategory, type MasterRecord, masterConfig } from "@/lib/masters/master-data";

interface MasterRecordSheetProps {
  allowDependencyCreation?: boolean;
  category: MasterCategory;
  finalFocus?: ComponentProps<typeof BackDismissibleSheetContent>["finalFocus"];
  fixedLabels?: Record<string, string>;
  fixedValues?: Record<string, string>;
  onOpenChange: (open: boolean) => void;
  onSave: (record: MasterRecord) => void;
  open: boolean;
  record?: MasterRecord;
}

export function MasterRecordSheet({
  allowDependencyCreation = true,
  category,
  finalFocus,
  fixedLabels,
  fixedValues,
  record,
  open,
  onOpenChange,
  onSave,
}: MasterRecordSheetProps) {
  const { role } = useRole();
  const [dependency, setDependency] = useState<{
    category: MasterCategory;
    onCreated: (record: MasterRecord) => void;
  } | null>(null);
  const [dependencyOpen, setDependencyOpen] = useState(false);
  const dependencyTriggerRef = useRef<HTMLElement | null>(null);
  const changeOpen = useCallback(
    (next: boolean) => {
      if (!next) {
        setDependencyOpen(false);
      }
      onOpenChange(next);
    },
    [onOpenChange]
  );
  const cancel = useCallback(() => changeOpen(false), [changeOpen]);
  const createDependency = useCallback(
    (nextCategory: MasterCategory, onCreated: (created: MasterRecord) => void) => {
      if (!(allowDependencyCreation && role === "admin")) {
        return;
      }
      dependencyTriggerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setDependency({ category: nextCategory, onCreated });
      setDependencyOpen(true);
    },
    [allowDependencyCreation, role]
  );
  const saveDependency = useCallback(
    (created: MasterRecord) => {
      if (role !== "admin") {
        return;
      }
      dependency?.onCreated(created);
      setDependencyOpen(false);
    },
    [dependency, role]
  );
  const save = useCallback(
    (saved: MasterRecord) => {
      if (role === "admin") {
        onSave(saved);
      }
    },
    [onSave, role]
  );
  const config = masterConfig[category];
  const Form = category === "customers" ? CustomerRecordForm : MasterForm;
  const editor =
    category === "contractors" ? (
      <ContractorSheetForm
        key={record?.id ?? "new-contractor"}
        onCancel={cancel}
        onSave={onSave}
        record={record}
      />
    ) : (
      <Form
        category={category}
        fixedLabels={fixedLabels}
        fixedValues={fixedValues}
        key={record?.id ?? "new"}
        onCancel={cancel}
        onCreateDependency={allowDependencyCreation ? createDependency : undefined}
        onSave={save}
        record={record}
      />
    );
  return (
    <BackDismissibleSheet onOpenChange={changeOpen} open={open && role === "admin"}>
      <BackDismissibleSheetContent
        className="erp-mobile-overlay erp-details-sheet"
        finalFocus={finalFocus}
      >
        <SheetHeader>
          <SheetTitle>
            {record ? "Edit" : "Add"} {config.singular}
          </SheetTitle>
          {category !== "customers" && <SheetDescription>{config.description}</SheetDescription>}
        </SheetHeader>
        {open && role === "admin" ? editor : null}
      </BackDismissibleSheetContent>
      {dependency ? (
        <MasterRecordSheet
          allowDependencyCreation={false}
          category={dependency.category}
          finalFocus={dependencyTriggerRef}
          key={dependency.category}
          onOpenChange={setDependencyOpen}
          onSave={saveDependency}
          open={open && dependencyOpen}
        />
      ) : null}
    </BackDismissibleSheet>
  );
}

/**
 * The contractor account is its own provider (effective-dated rates, payments, archival), so the
 * directory's contractor card saves through it instead of the master data provider.
 */
function ContractorSheetForm({
  onCancel,
  onSave,
  record,
}: {
  onCancel: () => void;
  onSave: (record: MasterRecord) => void;
  record?: MasterRecord;
}) {
  const { role } = useRole();
  const { saveContractor } = useContractorData();
  const submit = useCallback(
    async (saved: MasterRecord) => {
      if (role !== "admin") {
        return;
      }
      const result = await saveContractor(saved, { existing: Boolean(record) });
      if ("error" in result) {
        toast.add({ title: result.error, type: "error" });
        return;
      }
      toast.add({ title: "Contractor saved", type: "success" });
      onSave(saved);
    },
    [onSave, record, role, saveContractor]
  );
  const save = useCallback(
    (saved: MasterRecord) => {
      submit(saved).catch(() => undefined);
    },
    [submit]
  );
  return (
    <ContractorMasterForm
      key={record?.id ?? "new-contractor"}
      onCancel={onCancel}
      onSave={save}
      record={record}
    />
  );
}
