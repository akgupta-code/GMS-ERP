"use client";

import { type ChangeEvent, useCallback, useId } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { MasterRateFlow } from "@/hooks/use-master-rate-flow";
import { formatMasterRateAmount } from "@/lib/masters/master-data";
import { isFirstRateDate } from "@/lib/masters/master-rates";
import type { MasterRatePeriod } from "@/types/master-rate";
import { formatDisplayDate } from "@/utils/format-date";

/** The rate's typed state, supplied by the form. The text is kept as typed, so "12.0" stays "12.0". */
interface RateInput {
  error: string | null;
  onBlur: () => void;
  onChange: (value: string) => void;
  value: string;
}

/**
 * The scheduled change as one plain sentence against the amount in effect: "Rises to ₹650.00 on
 * 15 Dec 2026.", "Drops to ₹550.00 on …", or "Stays ₹600.00 from …" when the amount is the same.
 */
function scheduledSentence(currentAmount: string | undefined, next: MasterRatePeriod): string {
  const amount = formatMasterRateAmount(next.rate);
  const date = formatDisplayDate(next.effectiveOn);
  const direction =
    currentAmount === undefined ? 0 : Math.sign(Number(next.rate) - Number(currentAmount));
  if (direction > 0) {
    return `Rises to ${amount} on ${date}.`;
  }
  if (direction < 0) {
    return `Drops to ${amount} on ${date}.`;
  }
  return `Stays ${amount} from ${date}.`;
}

/**
 * The hint under the rate, as plain sentences: the period in effect, then the scheduled change when
 * there is one. While the history loads, the sentence waits on a placeholder of the same height.
 */
function RateHint({ flow }: { flow: MasterRateFlow }) {
  const { current, currentAmount, historyLoading, next } = flow;
  if (historyLoading) {
    return (
      <>
        In effect <Skeleton aria-hidden="true" className="inline-block h-3 w-20 align-middle" />
      </>
    );
  }
  let inEffect = "—";
  if (current) {
    inEffect = isFirstRateDate(current.effectiveOn)
      ? "In effect from the start."
      : `In effect since ${formatDisplayDate(current.effectiveOn)}.`;
  }
  return (
    <>
      {inEffect}
      {next ? ` ${scheduledSentence(currentAmount, next)}` : null}
    </>
  );
}

interface RateFieldProps {
  flow: MasterRateFlow;
  input: RateInput;
}

/**
 * The labelled rate input and its hint. The hint is always rendered, so nothing below it moves when
 * the history arrives: only its date part waits for the history, on a placeholder of the same height.
 */
export function RateField({ flow, input }: RateFieldProps) {
  const { rateLabel } = flow;
  const id = useId();
  const errorId = `${id}-error`;
  const { onChange } = input;
  const changeTyped = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value),
    [onChange]
  );
  return (
    <Field>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>{rateLabel}</FieldLabel>
      </div>
      <Input
        aria-describedby={input.error ? errorId : undefined}
        aria-invalid={input.error ? true : undefined}
        id={id}
        inputMode="decimal"
        min="0"
        onBlur={input.onBlur}
        onChange={changeTyped}
        step="0.01"
        type="number"
        value={input.value}
      />
      <div
        aria-busy={flow.historyLoading || undefined}
        className="text-left font-normal text-muted-foreground text-xs/relaxed leading-normal"
      >
        <RateHint flow={flow} />
      </div>
      {input.error ? (
        <FieldError id={errorId} role="alert">
          {input.error}
        </FieldError>
      ) : null}
    </Field>
  );
}
