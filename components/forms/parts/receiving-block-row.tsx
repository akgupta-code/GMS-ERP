"use client";

import { type MouseEvent, useCallback } from "react";
import { DimensionFields } from "@/components/forms/fields/dimension-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { DRESSING_PIECE_FIELDS } from "@/constants/factory-form";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { type FactoryLine, receivedVolumeText } from "@/lib/factory/factory-operations";

interface ReceivingBlockRowProps {
  line: FactoryLine;
  onChange: (key: string, value: string) => void;
}

export function ReceivingBlockRow({ line, onChange }: ReceivingBlockRowProps) {
  const confirmMeasurements = useCallback(
    (checked: boolean) => {
      if (checked) {
        onChange(`${line.id}::legacyDimensions`, "");
      }
    },
    [line.id, onChange]
  );
  const confirmFromLabel = useCallback(
    (event: MouseEvent<HTMLLabelElement>) => {
      event.preventDefault();
      confirmMeasurements(true);
    },
    [confirmMeasurements]
  );
  return (
    <FieldSet className="min-w-0 border bg-card p-4">
      <FieldLegend variant="label">{formatFactoryCode(line.id)} · Actual dimensions</FieldLegend>
      {line.values.legacyDimensions === "true" && (
        <FieldDescription>
          Legacy dimensions carried over from purchase. Verify all three measurements against the
          received block.
        </FieldDescription>
      )}
      <DimensionFields
        className="grid gap-4 sm:grid-cols-3"
        fieldKeyPrefix={line.id}
        fields={DRESSING_PIECE_FIELDS}
        onChange={onChange}
        values={line.values}
      />
      {line.values.legacyDimensions === "true" && (
        <Field className="erp-block-option" orientation="horizontal">
          <Checkbox
            aria-labelledby={`verify-label-${line.id}`}
            checked={false}
            id={`verify-${line.id}`}
            onCheckedChange={confirmMeasurements}
          />
          <FieldLabel
            className="erp-block-option-label"
            id={`verify-label-${line.id}`}
            onClick={confirmFromLabel}
          >
            Confirm these are the actual received dimensions
          </FieldLabel>
        </Field>
      )}
      <p aria-live="polite" className="text-muted-foreground text-xs tabular-nums">
        Actual received volume · {receivedVolumeText(line)}
      </p>
    </FieldSet>
  );
}
