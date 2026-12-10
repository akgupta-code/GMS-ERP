"use client";

import { XIcon } from "lucide-react";
import type { ComponentType } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TracePicker, type TracePickerConfig } from "@/components/workspaces/trace/trace-picker";
import { formatTraceCode } from "@/lib/trace/format";
import { recordModeConfig } from "@/lib/trace/modes";
import { useTraceOptionSearch } from "@/queries/trace/use-trace-option-search";
import type { TraceRecordMode } from "@/types/trace";

interface RecordPickerProps {
  onChange: (code: string) => void;
  userId: string;
  value: string;
}

const blockPicker: TracePickerConfig = {
  ariaLabel: "Block",
  emptyText: "No blocks found",
  getOptionLabel: (option) => formatTraceCode("block", option.code),
  getOptionValue: (option) => option.code,
  placeholder: "Choose block…",
  renderOption: (option) => (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="break-words">{formatTraceCode("block", option.code)}</span>
      <span className="break-words text-muted-foreground">{option.detail}</span>
    </span>
  ),
};

const lotPicker: TracePickerConfig = {
  ariaLabel: "Lot",
  emptyText: "No lots found",
  getOptionLabel: (option) => formatTraceCode("lot", option.code),
  getOptionValue: (option) => option.code,
  placeholder: "Choose lot…",
  renderOption: (option) => (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="break-words">{formatTraceCode("lot", option.code)}</span>
      <span className="break-words text-muted-foreground">{option.detail}</span>
    </span>
  ),
};

function makePicker(
  kind: "block" | "lot",
  config: TracePickerConfig
): ComponentType<RecordPickerProps> {
  return function RecordPicker({ onChange, userId, value }: RecordPickerProps) {
    const { fetcher, queryKey } = useTraceOptionSearch(kind, userId);
    return (
      <TracePicker
        config={config}
        fetcher={fetcher}
        onChange={onChange}
        queryKey={queryKey}
        value={value}
      />
    );
  };
}

/** The records a toggle view can pick from; a stage record has no picker and is entered from rows. */
const RECORD_PICKERS: Partial<Record<TraceRecordMode, ComponentType<RecordPickerProps>>> = {
  block: makePicker("block", blockPicker),
  lot: makePicker("lot", lotPicker),
};

interface TraceRecordModeControlsProps {
  code: string;
  hasCode: boolean;
  mode: TraceRecordMode;
  onChange: (code: string) => void;
  onClear: () => void;
  onClearStage: () => void;
  userId: string;
}

export function TraceRecordModeControls({
  code,
  hasCode,
  mode,
  onChange,
  onClear,
  onClearStage,
  userId,
}: TraceRecordModeControlsProps) {
  const config = recordModeConfig(mode);
  const Picker = RECORD_PICKERS[mode];
  if (config.picker && Picker) {
    return (
      <div className="flex w-full min-w-0 items-center gap-1 md:w-auto">
        <div className="min-w-0 flex-1 md:w-56 md:flex-none">
          <Picker onChange={onChange} userId={userId} value={code} />
        </div>
        {hasCode ? (
          <Button
            aria-label={`Clear ${mode}`}
            className="max-md:size-11"
            onClick={onClear}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <XIcon />
          </Button>
        ) : null}
      </div>
    );
  }
  if (!hasCode) return null;
  return (
    <div className="flex w-full min-w-0 max-w-sm items-center gap-1">
      <Badge className="min-w-0 max-w-full gap-1.5 truncate" variant="secondary">
        <span className="shrink-0">{config.label}</span>
        <span aria-hidden="true">·</span>
        <span className="truncate">{formatTraceCode(mode, code)}</span>
      </Badge>
      <Button
        aria-label={`Clear ${config.label}`}
        className="max-md:size-11"
        onClick={onClearStage}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <XIcon />
      </Button>
    </div>
  );
}
