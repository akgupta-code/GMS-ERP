"use client";

import { cn } from "cn";
import { format } from "date-fns";
import { ArrowLeftIcon, CheckIcon, ChevronRightIcon } from "lucide-react";
import { type FormEvent, useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import type { DateRange } from "react-day-picker";
import { DatePicker, MonthGrid } from "@/components/forms/fields/date-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { BLOCK_ACTIVITY_PERIOD_OPTIONS } from "@/constants/production-reports";
import type { BlockActivityPeriod, BlockActivityPreset } from "@/types/production-reports";
import {
  factoryToday,
  getBlockActivityPeriod,
  getMonthActivityRange,
  isValidActivityPeriod,
  parseActivityDate,
} from "@/utils/block-activity-period";

type EditorPreset = Extract<BlockActivityPreset, "month" | "custom">;
type FormView = "list" | EditorPreset;
type ViewDirection = "forward" | "backward";
interface FocusRequest {
  selector: string;
}

interface BlockActivityPeriodFormProps {
  onApply: (period: BlockActivityPeriod) => void;
  onCancel: () => void;
  value: BlockActivityPeriod;
}

function isEditorPreset(preset: BlockActivityPreset): preset is EditorPreset {
  return preset === "month" || preset === "custom";
}

const RELATIVE_OPTIONS = BLOCK_ACTIVITY_PERIOD_OPTIONS.filter(
  (option) => !isEditorPreset(option.value)
);
const EDITOR_OPTIONS = BLOCK_ACTIVITY_PERIOD_OPTIONS.filter((option) =>
  isEditorPreset(option.value)
);

interface PresetOptionProps {
  label: string;
  onChoose: (preset: BlockActivityPreset) => void;
  preset: BlockActivityPreset;
  selected: boolean;
}

function PresetOption({ label, onChoose, preset, selected }: PresetOptionProps) {
  const choose = useCallback(() => onChoose(preset), [onChoose, preset]);
  return (
    <li>
      <Button
        aria-current={selected ? "true" : undefined}
        className={cn("w-full justify-between font-normal", selected && "bg-muted text-foreground")}
        data-preset={preset}
        onClick={choose}
        type="button"
        variant="ghost"
      >
        {label}
        <span className="flex items-center gap-1">
          {selected ? <CheckIcon aria-hidden="true" /> : null}
          {isEditorPreset(preset) ? <ChevronRightIcon aria-hidden="true" /> : null}
        </span>
      </Button>
    </li>
  );
}

export function BlockActivityPeriodForm({
  onApply,
  onCancel,
  value,
}: BlockActivityPeriodFormProps) {
  const id = useId();
  const [view, setView] = useState<FormView>(() =>
    isEditorPreset(value.preset) ? value.preset : "list"
  );
  const [direction, setDirection] = useState<ViewDirection>("forward");
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(() =>
    isEditorPreset(value.preset) ? { selector: "[data-back]" } : null
  );
  const viewRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(value);
  const [calendarMonth, setCalendarMonth] = useState(
    () => parseActivityDate(value.range?.from ?? "") ?? new Date()
  );
  const from = draft.range?.from ?? "";
  const to = draft.range?.to ?? "";
  const selectedFrom = parseActivityDate(from);
  const selectedTo = parseActivityDate(to);
  const reversed = Boolean(selectedFrom && selectedTo && from > to);
  const valid = isValidActivityPeriod(draft);
  const editorTitle = EDITOR_OPTIONS.find((option) => option.value === view)?.label;
  const currentMonth = format(factoryToday(), "yyyy-MM");
  const appliedMonth = value.preset === "month" ? (value.range?.from ?? "").slice(0, 7) : "";

  // A layout effect runs inside the same commit as the view swap. Focus lands before Base UI's
  // focus-out handler checks for body focus, so it does not refocus the popup.
  useLayoutEffect(() => {
    if (!focusRequest) return;
    viewRef.current?.querySelector<HTMLElement>(focusRequest.selector)?.focus();
  }, [focusRequest]);

  const openEditor = useCallback(
    (preset: EditorPreset) => {
      if (preset === "custom") {
        let next = getBlockActivityPeriod(preset);
        if (draft.range) next = { preset, range: draft.range };
        setDraft(next);
        const start = parseActivityDate(next.range?.from ?? "");
        if (start) setCalendarMonth(start);
      }
      setDirection("forward");
      setFocusRequest({ selector: "[data-back]" });
      setView(preset);
    },
    [draft.range]
  );

  const goBack = useCallback(() => {
    if (view === "list") return;
    setDraft(value);
    setDirection("backward");
    setFocusRequest({ selector: `[data-preset="${view}"]` });
    setView("list");
  }, [value, view]);

  const chooseMonth = useCallback(
    (month: string) => {
      onApply({ preset: "month", range: getMonthActivityRange(month) });
    },
    [onApply]
  );

  const changeFrom = useCallback(
    (next: string) => {
      setDraft({ preset: "custom", range: { from: next, to } });
      const date = parseActivityDate(next);
      if (date) setCalendarMonth(date);
    },
    [to]
  );

  const changeTo = useCallback(
    (next: string) => {
      setDraft({ preset: "custom", range: { from, to: next } });
    },
    [from]
  );

  const changeRange = useCallback((range: DateRange | undefined) => {
    setDraft({
      preset: "custom",
      range: {
        from: range?.from ? format(range.from, "yyyy-MM-dd") : "",
        to: range?.to ? format(range.to, "yyyy-MM-dd") : "",
      },
    });
  }, []);

  const choosePreset = useCallback(
    (preset: BlockActivityPreset) => {
      if (isEditorPreset(preset)) {
        openEditor(preset);
        return;
      }
      onApply(getBlockActivityPeriod(preset));
    },
    [onApply, openEditor]
  );

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (valid) onApply(draft);
    },
    [draft, onApply, valid]
  );

  const listView = (
    <ul aria-label="Period" className="flex flex-col">
      {RELATIVE_OPTIONS.map((option) => (
        <PresetOption
          key={option.value}
          label={option.label}
          onChoose={choosePreset}
          preset={option.value}
          selected={value.preset === option.value}
        />
      ))}
      <li aria-hidden="true" className="my-1 h-px bg-border" />
      {EDITOR_OPTIONS.map((option) => (
        <PresetOption
          key={option.value}
          label={option.label}
          onChoose={choosePreset}
          preset={option.value}
          selected={value.preset === option.value}
        />
      ))}
    </ul>
  );

  const editorHeader = (
    <div className="flex items-center gap-2">
      <Button
        aria-label="Back to periods"
        data-back
        onClick={goBack}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <ArrowLeftIcon aria-hidden="true" />
      </Button>
      <h2 className="font-medium text-sm">{editorTitle}</h2>
    </div>
  );

  const monthView = (
    <div className="flex flex-col gap-3">
      {editorHeader}
      <MonthGrid
        className="w-full"
        max={currentMonth}
        onSelect={chooseMonth}
        value={appliedMonth}
      />
    </div>
  );

  const customView = (
    <div className="flex flex-col gap-3">
      {editorHeader}
      <FieldGroup className="grid grid-cols-2 gap-3">
        <Field className="min-w-0">
          <FieldLabel htmlFor={`${id}-from`}>From</FieldLabel>
          <DatePicker
            className="min-w-0"
            id={`${id}-from`}
            onChange={changeFrom}
            required
            value={from}
          />
        </Field>
        <Field className="min-w-0" data-invalid={reversed}>
          <FieldLabel htmlFor={`${id}-to`}>To</FieldLabel>
          <DatePicker
            aria-describedby={reversed ? `${id}-error` : undefined}
            aria-invalid={reversed}
            className="min-w-0"
            id={`${id}-to`}
            onChange={changeTo}
            required
            value={to}
          />
        </Field>
      </FieldGroup>
      {reversed ? (
        <FieldError id={`${id}-error`}>Choose an end date on or after the start date.</FieldError>
      ) : null}
      <Calendar
        className="mx-auto [--cell-size:--spacing(9)] md:[--cell-size:--spacing(10)]"
        mode="range"
        month={calendarMonth}
        numberOfMonths={1}
        onMonthChange={setCalendarMonth}
        onSelect={changeRange}
        selected={
          selectedFrom ? { from: selectedFrom, to: reversed ? undefined : selectedTo } : undefined
        }
      />
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={!valid} type="submit">
          Apply
        </Button>
      </div>
    </div>
  );

  const slideClass =
    direction === "forward"
      ? "motion-safe:slide-in-from-right-2"
      : "motion-safe:slide-in-from-left-2";

  return (
    <form className="flex min-w-0 flex-col" onSubmit={submit}>
      <div
        className={cn(
          "fade-in-0 -m-0.5 animate-in overflow-hidden p-0.5 duration-200 ease-out",
          slideClass
        )}
        key={view}
        ref={viewRef}
      >
        {view === "list" && listView}
        {view === "month" && monthView}
        {view === "custom" && customView}
      </div>
    </form>
  );
}
