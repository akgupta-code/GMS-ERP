"use client";

import { useCallback } from "react";
import { BookingLotMeasurements } from "@/components/forms/parts/booking-lot-measurements";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import type { AccessRole } from "@/lib/shell/access";
import type { BookingUnit } from "@/types/sale-booking";

interface BookingMeasurementFieldsProps {
  draft: FactoryDraft;
  /** The lots whose member slabs are still being read; each shows its loading row. */
  loadingLotIds: readonly string[];
  onChange: (draft: FactoryDraft) => void;
  onValueChange: (key: string, value: string) => void;
  records: FactoryRecords;
  role: AccessRole;
  unit: BookingUnit;
}

export function BookingMeasurementFields({
  draft,
  loadingLotIds,
  onChange,
  onValueChange,
  records,
  role,
  unit,
}: BookingMeasurementFieldsProps) {
  const changeUnit = useCallback(
    (values: string[]) => {
      const [value] = values;
      if (value === "cm" || value === "in") {
        onValueChange("measurementUnit", value);
      }
    },
    [onValueChange]
  );
  if (draft.lines.length === 0) return null;
  return (
    <FieldSet>
      <FieldLegend className="mb-2.5 flex w-full flex-wrap items-center justify-between gap-4">
        <span>Measurements · length × height</span>
        <ToggleGroup
          aria-label="Measurement unit"
          className="gap-0 rounded-md border border-input bg-muted/40 p-0.5"
          onValueChange={changeUnit}
          size="sm"
          spacing={0}
          value={[unit]}
          variant="default"
        >
          <ToggleGroupItem
            className="rounded-sm data-[state=on]:bg-background data-[state=on]:shadow-sm"
            value="in"
          >
            in
          </ToggleGroupItem>
          <ToggleGroupItem
            className="rounded-sm data-[state=on]:bg-background data-[state=on]:shadow-sm"
            value="cm"
          >
            cm
          </ToggleGroupItem>
        </ToggleGroup>
      </FieldLegend>
      <div className="flex min-w-0 flex-col gap-6">
        {draft.lotIds?.map((lotId) => (
          <BookingLotMeasurements
            draft={draft}
            key={lotId}
            loading={loadingLotIds.includes(lotId)}
            lotId={lotId}
            onChange={onChange}
            onValueChange={onValueChange}
            records={records}
            role={role}
            unit={unit}
          />
        ))}
      </div>
    </FieldSet>
  );
}
