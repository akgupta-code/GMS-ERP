"use client";

import { format } from "date-fns";
import { type FormEvent, useCallback, useId, useState } from "react";
import type { DateRange } from "react-day-picker";
import { DatePicker, MonthPicker } from "@/components/forms/fields/date-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BLOCK_ACTIVITY_PERIOD_OPTIONS } from "@/constants/production-reports";
import type { BlockActivityPeriod, BlockActivityPreset } from "@/types/production-reports";
import {
  getBlockActivityPeriod,
  getMonthActivityRange,
  isValidActivityPeriod,
  parseActivityDate,
} from "@/utils/block-activity-period";

interface BlockActivityPeriodFormProps {
  onApply: (period: BlockActivityPeriod) => void;
  onCancel: () => void;
  value: BlockActivityPeriod;
}

export function BlockActivityPeriodForm({
  onApply,
  onCancel,
  value,
}: BlockActivityPeriodFormProps) {
  const id = useId();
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

  const changePreset = useCallback(
    (preset: BlockActivityPreset | null) => {
      if (!preset) return;
      let next = getBlockActivityPeriod(preset);
      if (preset === "custom" && draft.range) next = { preset, range: draft.range };
      const currentStart = parseActivityDate(draft.range?.from ?? "");
      if (preset === "month" && currentStart) {
        next = { preset, range: getMonthActivityRange(format(currentStart, "yyyy-MM")) };
      }
      setDraft(next);
      const start = parseActivityDate(next.range?.from ?? "");
      if (start) setCalendarMonth(start);
    },
    [draft.range]
  );

  const changeMonth = useCallback((month: string) => {
    setDraft({ preset: "month", range: getMonthActivityRange(month) });
  }, []);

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

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (valid) onApply(draft);
    },
    [draft, onApply, valid]
  );

  return (
    <form className="flex min-w-0 flex-col gap-4" onSubmit={submit}>
      <FieldGroup className="gap-3">
        <Field>
          <FieldLabel htmlFor={`${id}-period`}>Period</FieldLabel>
          <Select
            items={BLOCK_ACTIVITY_PERIOD_OPTIONS}
            onValueChange={changePreset}
            value={draft.preset}
          >
            <SelectTrigger className="w-full" id={`${id}-period`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} className="erp-mobile-options">
              <SelectGroup>
                {BLOCK_ACTIVITY_PERIOD_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        {draft.preset === "month" ? (
          <Field>
            <FieldLabel htmlFor={`${id}-month`}>Month</FieldLabel>
            <MonthPicker
              id={`${id}-month`}
              onChange={changeMonth}
              required
              value={from.slice(0, 7)}
            />
          </Field>
        ) : null}
        {draft.preset !== "all-time" && draft.preset !== "month" ? (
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
        ) : null}
      </FieldGroup>
      {reversed ? (
        <FieldError id={`${id}-error`}>Choose an end date on or after the start date.</FieldError>
      ) : null}
      {draft.preset !== "all-time" && draft.preset !== "month" ? (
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
      ) : null}
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={!valid} type="submit">
          Apply
        </Button>
      </div>
    </form>
  );
}
