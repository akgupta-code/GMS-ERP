"use client";

import { CalendarDaysIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { BlockActivityPeriodForm } from "@/components/forms/main/block-activity-period-form";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import type { BlockActivityPeriod } from "@/types/production-reports";
import { formatActivityRange, formatBlockActivityPeriod } from "@/utils/block-activity-period";

interface BlockActivityPeriodPickerProps {
  onChange: (period: BlockActivityPeriod) => void;
  /** Extra classes for the trigger, so a caller can match the height of the controls beside it. */
  triggerClassName?: string;
  value: BlockActivityPeriod;
}

export function BlockActivityPeriodPicker({
  onChange,
  triggerClassName,
  value,
}: BlockActivityPeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const label = formatBlockActivityPeriod(value);
  const dateLabel = value.range ? formatActivityRange(value.range) : label;
  const apply = useCallback(
    (period: BlockActivityPeriod) => {
      onChange(period);
      setOpen(false);
    },
    [onChange]
  );
  const cancel = useCallback(() => setOpen(false), []);
  const accessibleLabel = label === dateLabel ? label : `${label}, ${dateLabel}`;

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger
        aria-label={`Activity date range: ${accessibleLabel}`}
        render={<Button className={triggerClassName} type="button" variant="outline" />}
      >
        <CalendarDaysIcon aria-hidden="true" data-icon="inline-start" />
        {label}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-(--available-height) w-72 max-w-[calc(100vw-2rem)] overflow-y-auto md:w-80"
      >
        <PopoverTitle className="sr-only">Activity date range</PopoverTitle>
        {open ? <BlockActivityPeriodForm onApply={apply} onCancel={cancel} value={value} /> : null}
      </PopoverContent>
    </Popover>
  );
}
