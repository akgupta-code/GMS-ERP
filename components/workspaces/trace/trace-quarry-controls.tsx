"use client";

import { MasterOptionSelect } from "@/components/forms/fields/master-option-select";
import { BlockActivityPeriodPicker } from "@/components/workspaces/blocks/block-activity-period-picker";
import type { BlockActivityPeriod } from "@/types/production-reports";

/** Mobile touch size for the quarry trigger and period button; desktop keeps the compact size. */
const CONTROL_CLASS = "max-md:h-11 max-md:min-h-11 max-md:text-sm";
/** On mobile the popover spans the full row between the gutters; desktop keeps the trigger's width. */
const QUARRY_POPOVER_CLASS =
  "max-md:w-[calc(100vw-2*var(--erp-mobile-gutter))] max-md:gap-3 max-md:p-3";

interface TraceQuarryControlsProps {
  onPeriodChange: (period: BlockActivityPeriod) => void;
  onQuarryChange: (quarryId: string, label: string) => void;
  period: BlockActivityPeriod;
  quarryId: string;
  quarryName: string | null;
}

export function TraceQuarryControls({
  onPeriodChange,
  onQuarryChange,
  period,
  quarryId,
  quarryName,
}: TraceQuarryControlsProps) {
  return (
    <div className="flex w-full flex-wrap items-end gap-2 md:w-auto">
      <div className="min-w-0 flex-1 md:w-56 md:flex-none">
        <MasterOptionSelect
          allLabel="All quarries"
          contentClassName={QUARRY_POPOVER_CLASS}
          kind="quarry"
          label="Quarry"
          onChange={onQuarryChange}
          selectedLabel={quarryName}
          triggerClassName={CONTROL_CLASS}
          value={quarryId}
        />
      </div>
      <BlockActivityPeriodPicker
        onChange={onPeriodChange}
        triggerClassName={CONTROL_CLASS}
        value={period}
      />
    </div>
  );
}
