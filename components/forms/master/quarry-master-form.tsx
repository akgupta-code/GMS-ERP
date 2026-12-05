"use client";

import { useCallback, useState } from "react";
import { MasterRecordField } from "@/components/forms/fields/master-record-field";
import { QuarryColoursField } from "@/components/forms/fields/quarry-colours-field";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import {
  QUARRY_OPENING_BLOCK_NUMBER_KEY,
  QUARRY_OPENING_BLOCK_YEAR_KEY,
} from "@/constants/block-numbering";
import { MASTER_LOCK_REASONS } from "@/constants/master-lock-reasons";
import { useMasterRecordForm } from "@/hooks/use-master-record-form";
import { createRecordId } from "@/lib/factory/create-record-id";
import { isQuarryNumberingLocked } from "@/lib/masters/block-numbering";
import { masterConfig } from "@/lib/masters/master-data";
import { usedQuarryColourNames } from "@/lib/masters/quarry-colours";
import type { MasterFormInput } from "@/types/master-form";

const quarryLockReasons: Record<string, string> = {
  abbreviation: MASTER_LOCK_REASONS.quarries.abbreviation,
  [QUARRY_OPENING_BLOCK_NUMBER_KEY]: MASTER_LOCK_REASONS.quarries.openingBlockNumber,
  name: MASTER_LOCK_REASONS.quarries.name,
};

interface QuarryMasterFormProps extends Omit<MasterFormInput, "category"> {}

export function QuarryMasterForm(props: QuarryMasterFormProps) {
  const { onCancel, onCreateDependency, fixedValues, record } = props;
  const usedColours = record ? usedQuarryColourNames(record) : [];
  const [colourRows, setColourRows] = useState(() =>
    (record?.colours?.length ? record.colours : [""]).map((name) => ({
      id: createRecordId(),
      locked: usedColours.includes(name),
      name,
    }))
  );
  const { clearError, error, inUse, isSaving, submit, update, values } = useMasterRecordForm({
    ...props,
    category: "quarries",
    colours: colourRows.map((row) => row.name),
  });
  // Sequence settings lock on saved block use, not on transport-rate use. Using the
  // saved record avoids locking mid-edit when a draft year matches existing blocks.
  const numberingLocked = record ? isQuarryNumberingLocked(record) : false;
  const updateMasterValue = useCallback(
    (key: string, value: string) =>
      update(key, key === "abbreviation" ? value.toUpperCase() : value),
    [update]
  );
  const updateColour = useCallback(
    (id: string, name: string) => {
      setColourRows((current) => current.map((row) => (row.id === id ? { ...row, name } : row)));
      clearError();
    },
    [clearError]
  );
  const addColour = useCallback(() => {
    setColourRows((current) => [...current, { id: createRecordId(), locked: false, name: "" }]);
    clearError();
  }, [clearError]);
  const removeColour = useCallback(
    (id: string) => {
      setColourRows((current) => current.filter((row) => row.id !== id));
      clearError();
    },
    [clearError]
  );
  const config = masterConfig.quarries;
  let submitLabel = `Add ${config.singular}`;
  if (record) {
    submitLabel = "Save changes";
  }
  if (isSaving) {
    submitLabel = "Saving…";
  }
  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <FieldGroup>
          {config.fields
            .filter((field) => field.key !== "colours")
            .map((field) => {
              if (field.key === QUARRY_OPENING_BLOCK_YEAR_KEY) {
                return null;
              }
              const openingField = field.key === QUARRY_OPENING_BLOCK_NUMBER_KEY;
              return (
                <MasterRecordField
                  category="quarries"
                  field={field}
                  fixed={Boolean(fixedValues && Object.hasOwn(fixedValues, field.key))}
                  key={field.key}
                  locked={openingField ? numberingLocked : inUse && field.type !== "number"}
                  lockedReason={quarryLockReasons[field.key]}
                  onChange={updateMasterValue}
                  onCreateDependency={onCreateDependency}
                  value={
                    field.key === "abbreviation"
                      ? (values[field.key] ?? "").toUpperCase()
                      : (values[field.key] ?? "")
                  }
                />
              );
            })}
          <QuarryColoursField
            onAdd={addColour}
            onChange={updateColour}
            onRemove={removeColour}
            rows={colourRows}
          />
          {error ? <FieldError role="alert">{error}</FieldError> : null}
        </FieldGroup>
      </div>
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button disabled={isSaving} onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={isSaving} type="submit">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
