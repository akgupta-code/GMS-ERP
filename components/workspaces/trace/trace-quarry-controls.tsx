"use client";

import { MasterOptionSelect } from "@/components/forms/fields/master-option-select";
import { BlockActivityPeriodPicker } from "@/components/workspaces/blocks/block-activity-period-picker";
import type { BlockActivityPeriod } from "@/types/production-reports";

/** The trace toolbar's control height and text size, matching the mode toggles on every width. */
const CONTROL_CLASS = "h-11 text-sm max-md:min-h-11";
/** Wide enough for the search box beside its button; never wider than the viewport. */
const QUARRY_POPOVER_CLASS = "min-w-[min(20rem,calc(100vw-2rem))] gap-3 p-3";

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
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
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
