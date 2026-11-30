"use client";

import { type ReactNode, useCallback } from "react";
import { MasterCreateAction } from "@/components/forms/fields/master-create-action";
import { MasterOptionSelect } from "@/components/forms/fields/master-option-select";
import { OperationInput } from "@/components/forms/fields/operation-input";
import { useRole } from "@/components/providers/role-provider";
import type { OperationField } from "@/lib/factory/factory-operations";
import type { MasterCategory, MasterRecord } from "@/lib/masters/master-data";
import type { MasterOptionKind } from "@/types/master-option";

/** The option kind a master-backed operation field reads, or null for a category with no picker. */
function optionKind(category: MasterCategory): MasterOptionKind | null {
  switch (category) {
    case "quarries":
      return "quarry";
    case "carriers":
      return "carrier";
    case "dressing":
      return "dressing";
    case "sawing":
      return "sawing";
    case "processing":
      return "processing";
    case "stock":
      return "consumable";
    default:
      return null;
  }
}

interface MasterOperationInputProps {
  disabled?: boolean;
  displayDecimalPlaces?: number;
  excludedOptions?: readonly string[];
  field: OperationField;
  fixedValues?: Record<string, string>;
  onChange: (key: string, value: string, label?: string) => void;
  /** The chosen option's display text, so the trigger shows it before its page is loaded. */
  selectedLabel?: string | null;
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
  selectedLabel = null,
  sourceControl,
  unit,
  value,
}: MasterOperationInputProps) {
  const { role } = useRole();
  const kind = field.master ? optionKind(field.master) : null;
  const created = useCallback(
    (record: MasterRecord) => onChange(field.key, record.id, record.values.name),
    [field.key, onChange]
  );
  const select = useCallback(
    (next: string, label: string) => onChange(field.key, next, label),
    [field.key, onChange]
  );
  const control =
    kind === null ? undefined : (
      <MasterOptionSelect
        disabled={disabled}
        exclude={excludedOptions}
        id={`factory-${field.key}`}
        kind={kind}
        label={field.label}
        onChange={select}
        selectedLabel={selectedLabel}
        type={field.master === "stock" ? fixedValues?.type : null}
        value={value}
      />
    );
  return (
    <OperationInput
      control={control}
      disabled={disabled}
      displayDecimalPlaces={displayDecimalPlaces}
      field={{
        ...field,
        optionItems: undefined,
        options: field.master ? undefined : field.options,
      }}
      labelAction={
        field.master && role === "admin" ? (
          <MasterCreateAction
            category={field.master}
            fixedValues={fixedValues}
            onCreated={created}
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
