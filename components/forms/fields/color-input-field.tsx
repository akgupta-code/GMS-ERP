"use client";

import { MasterOptionSelect } from "@/components/forms/fields/master-option-select";
import { OperationInput } from "@/components/forms/fields/operation-input";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FieldDescription } from "@/components/ui/field";
import { COLOR_OPERATION_FIELD } from "@/constants/factory-form";
import type { OperationField } from "@/lib/factory/factory-operations";
import { useQuarryColours } from "@/queries/master-values/use-quarry-colours";

interface ColorInputFieldProps {
  field?: OperationField;
  onChange: (key: string, value: string, label?: string) => void;
  quarryId: string;
  /** The chosen colour's display text, so it shows before its page is loaded. */
  selectedLabel?: string | null;
  value: string;
}

/** The quarry's colours, read on demand; a quarry with no colours points at Master data. */
export function ColorInputField({
  field = COLOR_OPERATION_FIELD,
  onChange,
  quarryId,
  selectedLabel = null,
  value,
}: ColorInputFieldProps) {
  const userId = useSessionUserId();
  const colours = useQuarryColours(userId, quarryId);
  const empty = quarryId !== "" && colours.data !== undefined && colours.data.length === 0;
  return (
    <div className="flex flex-col gap-2">
      <OperationInput
        control={
          <MasterOptionSelect
            disabled={!quarryId}
            id={`factory-${field.key}`}
            kind="colour"
            label={field.label}
            onChange={(next, label) => onChange(field.key, next, label)}
            quarry={quarryId}
            selectedLabel={selectedLabel}
            value={value}
          />
        }
        field={{ ...field, options: undefined }}
        onChange={onChange}
        value={value}
      />
      {empty ? (
        <FieldDescription>Add colours to this quarry in Master data first.</FieldDescription>
      ) : null}
      {quarryId === "" ? <FieldDescription>Select a quarry first.</FieldDescription> : null}
    </div>
  );
}
