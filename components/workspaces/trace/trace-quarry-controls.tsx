"use client";

import { MasterOptionSelect } from "@/components/forms/fields/master-option-select";
import { BlockActivityPeriodPicker } from "@/components/workspaces/blocks/block-activity-period-picker";
import type { BlockActivityPeriod } from "@/types/production-reports";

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
    <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
      <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
        <MasterOptionSelect
          allLabel="All quarries"
          kind="quarry"
          label="Quarry"
          onChange={onQuarryChange}
          selectedLabel={quarryName}
          value={quarryId}
        />
      </div>
      <BlockActivityPeriodPicker onChange={onPeriodChange} value={period} />
    </div>
  );
}
