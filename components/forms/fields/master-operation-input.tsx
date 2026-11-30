"use client";

import { type ReactNode, useCallback, useMemo } from "react";
import { MasterCreateAction } from "@/components/forms/fields/master-create-action";
import { OperationInput } from "@/components/forms/fields/operation-input";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import type { FactoryRecords, OperationField } from "@/lib/factory/factory-operations";
import type { MasterRecord } from "@/lib/masters/master-data";

interface MasterOperationInputProps {
  disabled?: boolean;
  displayDecimalPlaces?: number;
  excludedOptions?: readonly string[];
  field: OperationField;
  fixedValues?: Record<string, string>;
  onChange: (key: string, value: string, label?: string) => void;
  records: FactoryRecords;
  /** A caller's control that replaces a source field's list. */
  sourceControl?: ReactNode;
  unit?: string;
  value: string;
}

export function MasterOperationInput({
  disabled,
  displayDecimalPlaces,
  field,
  excludedOptions,
  fixedValues,
  onChange,
  records,
  sourceControl,
  unit,
  value,
}: MasterOperationInputProps) {
  const { role } = useRole();
  const { data } = useMasterData();
  const created = useCallback(
    (record: MasterRecord) => onChange(field.key, record.id, record.values.name),
    [field.key, onChange]
  );
  // A master field's rows carry the id the draft stores and the name it shows; the value never
  // leaves Master data as a name, so a rename cannot invalidate a saved draft.
  const optionItems = useMemo(() => {
    if (!field.master) return;
    return data[field.master]
      .filter((record) => field.master !== "stock" || record.values.type === fixedValues?.type)
      .filter((record) => !excludedOptions?.includes(record.id))
      .map((record) => ({ label: record.values.name, value: record.id }));
  }, [data, excludedOptions, field.master, fixedValues?.type]);
  return (
    <OperationInput
      disabled={disabled}
      displayDecimalPlaces={displayDecimalPlaces}
      field={{
        ...field,
        optionItems: optionItems ?? field.optionItems,
        options: field.master ? undefined : field.options,
      }}
      labelAction={
        field.master && role === "admin" ? (
          <MasterCreateAction
            category={field.master}
            fixedValues={fixedValues}
            onCreated={created}
            records={records}
          />
        ) : undefined
      }
      onChange={onChange}
      sourceControl={sourceControl}
      unit={unit}
      value={value}
    />
  );
}
