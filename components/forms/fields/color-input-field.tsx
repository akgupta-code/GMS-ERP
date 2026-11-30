"use client";

import { OperationInput } from "@/components/forms/fields/operation-input";
import { useMasterData } from "@/components/providers/master-data-provider";
import { FieldDescription } from "@/components/ui/field";
import { COLOR_OPERATION_FIELD } from "@/constants/factory-form";
import type { OperationField } from "@/lib/factory/factory-operations";
import { getQuarryColours } from "@/lib/masters/master-data";

interface ColorInputFieldProps {
  field?: OperationField;
  onChange: (key: string, value: string, label?: string) => void;
  quarryId: string;
  value: string;
}

export function ColorInputField({
  field = COLOR_OPERATION_FIELD,
  onChange,
  quarryId,
  value,
}: ColorInputFieldProps) {
  const { data } = useMasterData();
  const colours = getQuarryColours(quarryId, data);
  return (
    <div className="flex flex-col gap-2">
      <OperationInput
        field={{
          ...field,
          optionItems: colours.map((colour) => ({ label: colour.name, value: colour.id })),
        }}
        onChange={onChange}
        value={value}
      />
      {colours.length === 0 ? (
        <FieldDescription>
          {quarryId ? "Add colours to this quarry in Master data first." : "Select a quarry first."}
        </FieldDescription>
      ) : null}
    </div>
  );
}
