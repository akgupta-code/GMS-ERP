"use client";

import type { ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TRACE_MODES } from "@/lib/trace/modes";
import type { TraceMode } from "@/types/trace";

interface TraceHeaderProps {
  children: ReactNode;
  mode: TraceMode;
  onModeChange: (values: string[]) => void;
}

export function TraceHeader({ children, mode, onModeChange }: TraceHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="sr-only font-heading font-semibold text-3xl tracking-tight md:not-sr-only">
          Trace
        </h1>
        <ToggleGroup
          aria-label="Trace mode"
          onValueChange={onModeChange}
          size="sm"
          value={[mode]}
          variant="outline"
        >
          {Object.entries(TRACE_MODES).map(([value, config]) => (
            <ToggleGroupItem key={value} type="button" value={value}>
              {config.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="flex w-full min-w-0 flex-wrap items-end justify-end gap-2 sm:w-auto">
        {children}
      </div>
    </header>
  );
}
