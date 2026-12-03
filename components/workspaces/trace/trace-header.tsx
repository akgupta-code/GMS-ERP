"use client";

import type { ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TRACE_MODE_ORDER, TRACE_MODES } from "@/lib/trace/modes";
import { cn } from "@/lib/utils";
import type { TraceMode } from "@/types/trace";

interface TraceHeaderProps {
  children: ReactNode;
  mode: TraceMode;
  onModeChange: (values: string[]) => void;
}

/** Mobile touch size for the toolbar's controls; desktop keeps the compact shadcn toggle size. */
const TOGGLE_ITEM_CLASS = "max-md:h-11 max-md:text-sm";

export function TraceHeader({ children, mode, onModeChange }: TraceHeaderProps) {
  const modeConfig = TRACE_MODES[mode];
  // Quarry and the block and lot pickers take their own row; stage records stay on the toolbar row.
  const ownRow = modeConfig.kind === "scope" || (modeConfig.kind === "record" && modeConfig.picker);
  return (
    <header className="flex min-w-0 flex-wrap items-center gap-2 md:flex-nowrap md:items-end md:justify-between">
      <div className="flex min-w-0 shrink-0 items-center gap-3">
        <h1 className="sr-only font-heading font-semibold text-3xl tracking-tight md:not-sr-only">
          Trace
        </h1>
        <ToggleGroup
          aria-label="Trace mode"
          className="shrink-0"
          onValueChange={onModeChange}
          size="sm"
          value={[mode]}
          variant="outline"
        >
          {TRACE_MODE_ORDER.map((value) => {
            const config = TRACE_MODES[value];
            const Icon = config.icon;
            return (
              <ToggleGroupItem
                className={TOGGLE_ITEM_CLASS}
                key={value}
                type="button"
                value={value}
              >
                <Icon aria-hidden="true" />
                <span className="sr-only md:not-sr-only">{config.label}</span>
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </div>
      <div
        className={cn(
          "flex min-w-0 items-center gap-2",
          ownRow
            ? "w-full justify-start md:w-auto md:flex-none md:justify-end"
            : "flex-1 justify-end md:w-auto md:flex-none"
        )}
      >
        {children}
      </div>
    </header>
  );
}
