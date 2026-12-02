"use client";

import { XIcon } from "lucide-react";
import type { ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { TracePicker, type TracePickerConfig } from "@/components/workspaces/trace/trace-picker";
import type { PagedOptionFetcher } from "@/hooks/use-paged-option-search";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { useTraceBlockSearch } from "@/queries/trace/use-trace-block-search";
import { useTraceLotSearch } from "@/queries/trace/use-trace-lot-search";
import type { TracePickerOption, TraceRecordMode } from "@/types/trace";

interface RecordPickerProps {
  onChange: (code: string) => void;
  userId: string;
  value: string;
}

interface RecordSearch {
  fetcher: PagedOptionFetcher<TracePickerOption>;
  queryKey: (search: string) => readonly unknown[];
}

const blockPicker: TracePickerConfig = {
  ariaLabel: "Block",
  emptyText: "No blocks found",
  getOptionLabel: (option) => formatFactoryCode(option.code),
  getOptionValue: (option) => option.code,
  placeholder: "Choose block…",
  renderOption: (option) => (
    <span className="flex min-w-0 flex-col">
      <span className="truncate">{formatFactoryCode(option.code)}</span>
      <span className="truncate text-muted-foreground">{option.detail}</span>
    </span>
  ),
};

const lotPicker: TracePickerConfig = {
  ariaLabel: "Lot",
  emptyText: "No lots found",
  getOptionLabel: (option) => option.code,
  getOptionValue: (option) => option.code,
  placeholder: "Choose lot…",
  renderOption: (option) => (
    <span className="flex min-w-0 flex-col">
      <span className="truncate">{option.code}</span>
      <span className="truncate text-muted-foreground">{option.detail}</span>
    </span>
  ),
};

function makePicker(
  useSearch: (userId: string) => RecordSearch,
  config: TracePickerConfig
): ComponentType<RecordPickerProps> {
  return function RecordPicker({ onChange, userId, value }: RecordPickerProps) {
    const { fetcher, queryKey } = useSearch(userId);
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

const RECORD_PICKERS: Record<TraceRecordMode, ComponentType<RecordPickerProps>> = {
  block: makePicker(useTraceBlockSearch, blockPicker),
  lot: makePicker(useTraceLotSearch, lotPicker),
};

interface TraceRecordModeControlsProps {
  code: string;
  hasCode: boolean;
  mode: TraceRecordMode;
  onChange: (code: string) => void;
  onClear: () => void;
  userId: string;
}

export function TraceRecordModeControls({
  code,
  hasCode,
  mode,
  onChange,
  onClear,
  userId,
}: TraceRecordModeControlsProps) {
  const { [mode]: Picker } = RECORD_PICKERS;
  return (
    <div className="flex w-full min-w-0 max-w-sm items-center gap-1">
      <div className="min-w-0 flex-1">
        <Picker onChange={onChange} userId={userId} value={code} />
      </div>
      {hasCode ? (
        <Button
          aria-label={`Clear ${mode}`}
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
