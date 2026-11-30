"use client";

import { useCallback } from "react";
import {
  BookingMeasurementTableShell,
  groupLinesByBlock,
  type MeasurementGroup,
} from "@/components/tables/booking-measurement-table-parts";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { storeBookingDimension } from "@/lib/sales/sale-bookings";
import type { BookingUnit } from "@/types/sale-booking";

interface BookingMeasurementEditTableProps {
  draft: FactoryDraft;
  lotId?: string;
  onChange?: (draft: FactoryDraft) => void;
  onSelectionChange?: (ids: string[]) => void;
  onValueChange?: (key: string, value: string) => void;
  showActual?: boolean;
  unit: BookingUnit;
}

/** The measurements being loaded into a booking, with the selection and dimension inputs. */
export function BookingMeasurementEditTable({
  draft,
  lotId,
  onChange,
  onValueChange,
  onSelectionChange,
  showActual = true,
  unit,
}: BookingMeasurementEditTableProps) {
  const selected = new Set(draft.selectedIds);
  const lines = draft.lines.filter(
    (line) =>
      (lotId === undefined || line.values.lot === lotId) &&
      (onChange || onSelectionChange || selected.has(line.id))
  );
  const groups: readonly MeasurementGroup[] =
    lotId === undefined ? [["", lines]] : groupLinesByBlock(lines);
  const selectable = Boolean(onChange || onSelectionChange);
  const selectedCount = lines.filter((line) => selected.has(line.id)).length;
  const selectionLabel = onChange ? "Select all slabs" : "Select all remaining booked slabs";
  const updateDimension = useCallback(
    (key: string, value: string) => {
      const [id, field] = key.split("::");
      if (!draft.selectedIds.includes(id)) return;
      if (onValueChange) {
        onValueChange(key, value);
        return;
      }
      onChange?.({
        ...draft,
        lines: draft.lines.map((line) =>
          line.id === id
            ? { ...line, values: { ...line.values, [field]: storeBookingDimension(value, unit) } }
            : line
        ),
      });
    },
    [draft, onChange, onValueChange, unit]
  );
  const updateInclude = useCallback(
    (id: string, included: boolean) => {
      const selectedIds = included
        ? [...new Set([...draft.selectedIds, id])]
        : draft.selectedIds.filter((item) => item !== id);
      if (onSelectionChange) onSelectionChange(selectedIds);
      else onChange?.({ ...draft, selectedIds });
    },
    [draft, onChange, onSelectionChange]
  );
  const selectAll = useCallback(
    (checked: boolean) => {
      const ids = new Set(lines.map((line) => line.id));
      const otherIds = draft.selectedIds.filter((id) => !ids.has(id));
      const selectedIds = checked ? [...otherIds, ...ids] : otherIds;
      if (onSelectionChange) onSelectionChange(selectedIds);
      else onChange?.({ ...draft, selectedIds });
    },
    [draft, lines, onChange, onSelectionChange]
  );
  return (
    <BookingMeasurementTableShell
      editable={Boolean(onChange)}
      groups={groups}
      lotId={lotId}
      onInclude={updateInclude}
      onSelectAll={selectAll}
      onValueChange={updateDimension}
      selectable={selectable}
      selected={selected}
      selectedCount={selectedCount}
      selectionLabel={selectionLabel}
      showActual={showActual}
      unit={unit}
    />
  );
}
