"use client";

import { cn } from "cn";
import { format, isValid, parseISO } from "date-fns";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { type ReactNode, useCallback, useRef, useState } from "react";
import type { Matcher } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDisplayDateTime } from "@/utils/format-date";

const DATE_VALUE_FORMAT = "yyyy-MM-dd";
const DATE_DISPLAY_FORMAT = "d MMM yyyy";
const DATETIME_VALUE_FORMAT = "yyyy-MM-dd'T'HH:mm";
const MONTH_DISPLAY_FORMAT = "MMM yyyy";
const DEFAULT_PLACEHOLDER = "Select…";
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));
const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const TRIGGER_CLASS =
  "erp-date-picker-trigger flex h-8 w-full min-w-0 items-center justify-between gap-1.5 rounded-none border border-input bg-transparent px-2.5 py-1 text-left text-xs whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive/20 md:text-xs dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

const CLEAR_BUTTON_CLASS =
  "absolute top-1/2 right-1 -translate-y-1/2 rounded-none p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring/50 focus-visible:outline-none";

function parseDateValue(value: string): Date | undefined {
  if (!value) {
    return;
  }
  const date = parseISO(value);
  return isValid(date) && format(date, DATE_VALUE_FORMAT) === value ? date : undefined;
}

function parseDateTimeValue(value: string): Date | undefined {
  if (!value) {
    return;
  }
  const date = parseISO(value);
  return isValid(date) && format(date, DATETIME_VALUE_FORMAT) === value ? date : undefined;
}

function parseMonthValue(value: string): Date | undefined {
  if (!value) {
    return;
  }
  const date = parseISO(`${value}-01`);
  return isValid(date) && format(date, DATE_VALUE_FORMAT) === `${value}-01` ? date : undefined;
}

function monthDisabled(year: number, monthIndex: number, min?: Date, max?: Date): boolean {
  const candidate = new Date(year, monthIndex, 1);
  if (min && candidate < new Date(min.getFullYear(), min.getMonth(), 1)) {
    return true;
  }
  if (max && candidate > new Date(max.getFullYear(), max.getMonth(), 1)) {
    return true;
  }
  return false;
}

interface PickerTriggerProps {
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "aria-required"?: boolean;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  hasValue: boolean;
  icon: ReactNode;
  id?: string;
}

function PickerTrigger({ children, className, hasValue, icon, ...props }: PickerTriggerProps) {
  return (
    <PopoverTrigger className={cn(TRIGGER_CLASS, className)} {...props}>
      <span className={cn("min-w-0 truncate", !hasValue && "text-muted-foreground")}>
        {children}
      </span>
      {icon}
    </PopoverTrigger>
  );
}

interface ClearButtonProps {
  label: string;
  onClick: () => void;
}

function ClearButton({ label, onClick }: ClearButtonProps) {
  return (
    <button aria-label={label} className={CLEAR_BUTTON_CLASS} onClick={onClick} type="button">
      <XIcon aria-hidden="true" className="size-3.5" />
    </button>
  );
}

function ignoreValueChange() {
  // The picker owns the value; this input only carries the required constraint.
}

interface RequiredInputProps {
  name?: string;
  onInvalid: () => void;
  value: string;
}

/**
 * A visually hidden native input so `required` keeps taking part in the form's constraint
 * validation, the way a Base UI select's bubble input does.
 */
function RequiredInput({ name, onInvalid, value }: RequiredInputProps) {
  return (
    <input
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-0"
      name={name}
      onChange={ignoreValueChange}
      onInvalid={onInvalid}
      required
      tabIndex={-1}
      value={value}
    />
  );
}

interface DatePickerProps {
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
  disabled?: boolean;
  id?: string;
  /** Latest selectable date as `YYYY-MM-DD`. */
  max?: string;
  /** Earliest selectable date as `YYYY-MM-DD`. */
  min?: string;
  name?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  /** Value as `YYYY-MM-DD`, empty when unset. */
  value: string;
}

export function DatePicker({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  disabled,
  id,
  max,
  min,
  name,
  onChange,
  placeholder = DEFAULT_PLACEHOLDER,
  required,
  value,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseDateValue(value);
  const minDate = min ? parseDateValue(min) : undefined;
  const maxDate = max ? parseDateValue(max) : undefined;
  const disabledDays: Matcher[] = [];
  if (minDate) {
    disabledDays.push({ before: minDate });
  }
  if (maxDate) {
    disabledDays.push({ after: maxDate });
  }
  const select = useCallback(
    (date: Date | undefined) => {
      if (!date) {
        return;
      }
      onChange(format(date, DATE_VALUE_FORMAT));
      setOpen(false);
    },
    [onChange]
  );
  const label = selected ? format(selected, DATE_DISPLAY_FORMAT) : placeholder;
  const showClear = Boolean(selected) && !(required || disabled);
  const clear = useCallback(() => onChange(""), [onChange]);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const focusTrigger = useCallback(() => {
    wrapperRef.current?.querySelector("button")?.focus();
  }, []);

  return (
    <div className={cn("relative", className)} ref={wrapperRef}>
      <Popover onOpenChange={setOpen} open={open}>
        <PickerTrigger
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          aria-required={required}
          className={showClear ? "pr-7" : undefined}
          disabled={disabled}
          hasValue={Boolean(selected)}
          icon={
            showClear ? null : (
              <CalendarIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            )
          }
          id={id}
        >
          {label}
        </PickerTrigger>
        <PopoverContent align="start" className="w-auto p-0" side="bottom" sideOffset={4}>
          <Calendar
            defaultMonth={selected}
            disabled={disabledDays.length > 0 ? disabledDays : undefined}
            mode="single"
            onSelect={select}
            selected={selected}
          />
        </PopoverContent>
      </Popover>
      {showClear ? <ClearButton label="Clear date" onClick={clear} /> : null}
      {required ? <RequiredInput name={name} onInvalid={focusTrigger} value={value} /> : null}
      {name && !required ? <input name={name} type="hidden" value={value} /> : null}
    </div>
  );
}

interface MonthPickerProps {
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
  disabled?: boolean;
  id?: string;
  /** Latest selectable month as `YYYY-MM`. */
  max?: string;
  /** Earliest selectable month as `YYYY-MM`. */
  min?: string;
  name?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  /** Value as `YYYY-MM`, empty when unset. */
  value: string;
}

interface MonthGridProps {
  className?: string;
  /** Latest selectable month as `YYYY-MM`. */
  max?: string;
  /** Earliest selectable month as `YYYY-MM`. */
  min?: string;
  onSelect: (value: string) => void;
  /** Selected month as `YYYY-MM`, empty when none. */
  value: string;
}

export function MonthGrid({ className, max, min, onSelect, value }: MonthGridProps) {
  const selected = parseMonthValue(value);
  const minDate = min ? parseMonthValue(min) : undefined;
  const maxDate = max ? parseMonthValue(max) : undefined;
  const [viewYear, setViewYear] = useState(() => (selected ?? new Date()).getFullYear());
  const previousYearDisabled = minDate !== undefined && viewYear - 1 < minDate.getFullYear();
  const nextYearDisabled = maxDate !== undefined && viewYear + 1 > maxDate.getFullYear();
  const selectMonth = useCallback(
    (monthIndex: number) => {
      onSelect(`${viewYear}-${String(monthIndex + 1).padStart(2, "0")}`);
    },
    [onSelect, viewYear]
  );
  const previousYear = useCallback(() => setViewYear((year) => year - 1), []);
  const nextYear = useCallback(() => setViewYear((year) => year + 1), []);

  return (
    <div className={cn("flex w-56 flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-1">
        <Button
          aria-label="Previous year"
          disabled={previousYearDisabled}
          onClick={previousYear}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <ChevronLeftIcon />
        </Button>
        <span className="font-medium text-sm">{viewYear}</span>
        <Button
          aria-label="Next year"
          disabled={nextYearDisabled}
          onClick={nextYear}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <ChevronRightIcon />
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {MONTH_LABELS.map((monthLabel, monthIndex) => (
          <MonthButton
            disabled={monthDisabled(viewYear, monthIndex, minDate, maxDate)}
            key={monthLabel}
            label={monthLabel}
            monthIndex={monthIndex}
            onSelect={selectMonth}
            selected={selected?.getFullYear() === viewYear && selected.getMonth() === monthIndex}
          />
        ))}
      </div>
    </div>
  );
}

export function MonthPicker({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  disabled,
  id,
  max,
  min,
  name,
  onChange,
  placeholder = DEFAULT_PLACEHOLDER,
  required,
  value,
}: MonthPickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseMonthValue(value);
  const selectMonth = useCallback(
    (next: string) => {
      onChange(next);
      setOpen(false);
    },
    [onChange]
  );
  const label = selected ? format(selected, MONTH_DISPLAY_FORMAT) : placeholder;
  const showClear = Boolean(selected) && !(required || disabled);
  const clear = useCallback(() => onChange(""), [onChange]);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const focusTrigger = useCallback(() => {
    wrapperRef.current?.querySelector("button")?.focus();
  }, []);

  return (
    <div className={cn("relative", className)} ref={wrapperRef}>
      <Popover onOpenChange={setOpen} open={open}>
        <PickerTrigger
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          aria-required={required}
          className={showClear ? "pr-7" : undefined}
          disabled={disabled}
          hasValue={Boolean(selected)}
          icon={
            showClear ? null : (
              <CalendarIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            )
          }
          id={id}
        >
          {label}
        </PickerTrigger>
        <PopoverContent align="start" className="w-auto p-2.5" side="bottom" sideOffset={4}>
          <MonthGrid max={max} min={min} onSelect={selectMonth} value={value} />
        </PopoverContent>
      </Popover>
      {showClear ? <ClearButton label="Clear month" onClick={clear} /> : null}
      {required ? <RequiredInput name={name} onInvalid={focusTrigger} value={value} /> : null}
      {name && !required ? <input name={name} type="hidden" value={value} /> : null}
    </div>
  );
}

interface DateTimePickerProps {
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
  disabled?: boolean;
  id?: string;
  /** Latest selectable day as `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`. */
  max?: string;
  /** Earliest selectable day as `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`. */
  min?: string;
  name?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  /** Value as `YYYY-MM-DDTHH:MM` (floating local time), empty when unset. */
  value: string;
}

export function DateTimePicker({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  disabled,
  id,
  max,
  min,
  name,
  onChange,
  placeholder = DEFAULT_PLACEHOLDER,
  required,
  value,
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseDateTimeValue(value);
  const minDate = min ? parseDateValue(min.slice(0, 10)) : undefined;
  const maxDate = max ? parseDateValue(max.slice(0, 10)) : undefined;
  const disabledDays: Matcher[] = [];
  if (minDate) {
    disabledDays.push({ before: minDate });
  }
  if (maxDate) {
    disabledDays.push({ after: maxDate });
  }
  const hourValue = selected ? String(selected.getHours()).padStart(2, "0") : null;
  const minuteValue = selected ? String(selected.getMinutes()).padStart(2, "0") : null;
  const selectDay = useCallback(
    (day: Date | undefined) => {
      if (!day) {
        return;
      }
      const base = parseDateTimeValue(value) ?? new Date();
      const next = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        base.getHours(),
        base.getMinutes()
      );
      onChange(format(next, DATETIME_VALUE_FORMAT));
    },
    [onChange, value]
  );
  const changeHour = useCallback(
    (next: string | null) => {
      if (!next) {
        return;
      }
      const base = parseDateTimeValue(value) ?? new Date();
      const date = new Date(
        base.getFullYear(),
        base.getMonth(),
        base.getDate(),
        Number(next),
        base.getMinutes()
      );
      onChange(format(date, DATETIME_VALUE_FORMAT));
    },
    [onChange, value]
  );
  const changeMinute = useCallback(
    (next: string | null) => {
      if (!next) {
        return;
      }
      const base = parseDateTimeValue(value) ?? new Date();
      const date = new Date(
        base.getFullYear(),
        base.getMonth(),
        base.getDate(),
        base.getHours(),
        Number(next)
      );
      onChange(format(date, DATETIME_VALUE_FORMAT));
    },
    [onChange, value]
  );
  const label = selected ? formatDisplayDateTime(value) : placeholder;
  const showClear = Boolean(selected) && !(required || disabled);
  const clear = useCallback(() => onChange(""), [onChange]);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const focusTrigger = useCallback(() => {
    wrapperRef.current?.querySelector("button")?.focus();
  }, []);

  return (
    <div className={cn("relative", className)} ref={wrapperRef}>
      <Popover onOpenChange={setOpen} open={open}>
        <PickerTrigger
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          aria-required={required}
          className={showClear ? "pr-7" : undefined}
          disabled={disabled}
          hasValue={Boolean(selected)}
          icon={
            showClear ? null : (
              <CalendarIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            )
          }
          id={id}
        >
          {label}
        </PickerTrigger>
        <PopoverContent align="start" className="w-auto p-0" side="bottom" sideOffset={4}>
          <Calendar
            defaultMonth={selected}
            disabled={disabledDays.length > 0 ? disabledDays : undefined}
            mode="single"
            onSelect={selectDay}
            selected={selected}
          />
          <div className="flex items-center justify-center gap-1 border-t px-2 py-2">
            <Select onValueChange={changeHour} value={hourValue}>
              <SelectTrigger aria-label="Hour" className="w-16">
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="erp-mobile-options">
                <SelectGroup>
                  {HOUR_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <span aria-hidden="true" className="text-xs">
              :
            </span>
            <Select onValueChange={changeMinute} value={minuteValue}>
              <SelectTrigger aria-label="Minute" className="w-16">
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="erp-mobile-options">
                <SelectGroup>
                  {MINUTE_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </PopoverContent>
      </Popover>
      {showClear ? <ClearButton label="Clear date and time" onClick={clear} /> : null}
      {required ? <RequiredInput name={name} onInvalid={focusTrigger} value={value} /> : null}
      {name && !required ? <input name={name} type="hidden" value={value} /> : null}
    </div>
  );
}

interface MonthButtonProps {
  disabled: boolean;
  label: string;
  monthIndex: number;
  onSelect: (monthIndex: number) => void;
  selected: boolean;
}

function MonthButton({ disabled, label, monthIndex, onSelect, selected }: MonthButtonProps) {
  const select = useCallback(() => onSelect(monthIndex), [monthIndex, onSelect]);
  return (
    <Button
      aria-pressed={selected}
      className={cn(
        "h-8 w-full font-normal",
        selected &&
          "bg-primary text-primary-foreground hover:bg-primary/80 hover:text-primary-foreground"
      )}
      disabled={disabled}
      onClick={select}
      type="button"
      variant="ghost"
    >
      {label}
    </Button>
  );
}
