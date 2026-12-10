"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { formatMasterRateAmount } from "@/lib/masters/master-data";
import {
  formatMasterRepriceSentence,
  formatMasterSoldSlabSentence,
  isFirstRateDate,
  periodSpan,
  rateOn,
} from "@/lib/masters/master-rates";
import type { MasterRatePeriod, MasterRateSummary } from "@/types/master-rate";
import { formatDisplayDate } from "@/utils/format-date";
import { formatDecimal } from "@/utils/format-decimal";

/** The figures of a reviewed change, read from the summary the database computed. */
interface ReviewFacts {
  after: number | null;
  before: string | null;
  from: string;
  /** The period the change names: a correction or a removal. Null for a new period. */
  period: MasterRatePeriod | null;
  removal: boolean;
}

/**
 * The review's figures. A correction or a removal names the period the flow holds, which is the
 * looked-up period when its page was not loaded; a new period starts on the summary's date.
 */
function reviewFacts(
  summary: MasterRateSummary,
  namedPeriod: MasterRatePeriod | null,
  periods: readonly MasterRatePeriod[]
): ReviewFacts {
  const { action, effectiveOn, rate } = summary.input;
  let before: string | null = namedPeriod?.rate ?? null;
  if (action === "add") {
    before = effectiveOn ? (rateOn(periods, effectiveOn)?.rate ?? null) : null;
  }
  const from = action === "remove" ? (namedPeriod?.effectiveOn ?? "") : (effectiveOn ?? "");
  return {
    after: rate,
    before,
    from,
    period: namedPeriod,
    removal: action === "remove",
  };
}

interface MasterRateReviewProps {
  /** Rows that come before the rate rows, e.g. an identity change saved with the rate. */
  changes?: ReactNode;
  /** The period a correction or removal names; null for a new period, which starts on the summary's date. */
  namedPeriod: MasterRatePeriod | null;
  /** The loaded periods, which supply the amount in force before a new period. */
  periods: readonly MasterRatePeriod[];
  summary: MasterRateSummary;
  /** The heading: "Confirm rate change", "Confirm changes", or "Confirm removal" for a removal. */
  title?: string;
}

/**
 * The review of a change, in the sheet: the amount from → to, then "From" for a new period or
 * "Period" for a correction; a removal names the amount and its span. A power change also lists its
 * three inputs. The two sentences follow.
 */
export function MasterRateReview({
  changes,
  namedPeriod,
  periods,
  summary,
  title,
}: MasterRateReviewProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  const facts = reviewFacts(summary, namedPeriod, periods);
  const after = facts.after === null ? "" : formatMasterRateAmount(facts.after);
  const before = facts.before === null ? null : formatMasterRateAmount(facts.before);
  let heading = title ?? "Confirm rate change";
  if (title === undefined && facts.removal) {
    heading = "Confirm removal";
  }
  return (
    <div className="flex flex-col gap-5">
      <h3 className="font-heading font-semibold text-base" ref={headingRef} tabIndex={-1}>
        {heading}
      </h3>
      {facts.removal ? (
        <RemovalLine before={before} named={facts.period} />
      ) : (
        <ChangeRows
          after={after}
          before={before}
          changes={changes}
          from={facts.from}
          named={facts.period}
        />
      )}
      {summary.input.kind === "power" && !facts.removal ? (
        <PowerInputRows
          after={{
            fixedAmount: summary.input.fixedAmount,
            productionEstimate: summary.input.productionEstimate,
            variableRate: summary.input.variableRate,
          }}
          before={facts.period}
        />
      ) : null}
      <div className="flex flex-col gap-1 text-muted-foreground text-sm">
        <p>{formatMasterRepriceSentence(summary)}</p>
        <p>{formatMasterSoldSlabSentence(summary)}</p>
      </div>
    </div>
  );
}

interface PowerInputRowsProps {
  after: {
    fixedAmount: number | null;
    productionEstimate: number | null;
    variableRate: number | null;
  };
  before: MasterRatePeriod | null;
}

/** A power change's three inputs, as "from → to" when it corrects a period. */
function PowerInputRows({ after, before }: PowerInputRowsProps) {
  const rows = [
    {
      after: moneyText(after.fixedAmount),
      before: before === null ? null : formatMasterRateAmount(before.fixedAmount ?? ""),
      label: "Monthly fixed amount (₹)",
    },
    {
      after: quantityText(after.productionEstimate),
      before:
        before === null || before.productionEstimate === null
          ? null
          : formatDecimal(Number(before.productionEstimate)),
      label: "Production estimate (sq. ft. / month)",
    },
    {
      after: moneyText(after.variableRate),
      before: before === null ? null : formatMasterRateAmount(before.variableRate ?? ""),
      label: "Variable cost / sq. ft. (₹)",
    },
  ];
  return (
    <dl className="flex flex-col gap-4">
      {rows.map((row) => (
        <div className="flex flex-col gap-1" key={row.label}>
          <dt className="text-muted-foreground text-xs">{row.label}</dt>
          <dd className="text-sm tabular-nums">
            {row.before === null ? row.after : `${row.before} → ${row.after}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function moneyText(value: number | null): string {
  return value === null ? "" : formatMasterRateAmount(value);
}

function quantityText(value: number | null): string {
  return value === null ? "" : formatDecimal(value);
}

interface RemovalLineProps {
  before: string | null;
  named: MasterRatePeriod | null;
}

/** A removal's one line: "Remove ₹550 · 01 Nov 2026 – 04 Dec 2026". */
function RemovalLine({ before, named }: RemovalLineProps) {
  return (
    <p className="font-medium text-sm tabular-nums">
      Remove {before ?? "—"} {named === null ? "" : `· ${periodSpan(named)}`}
    </p>
  );
}

interface ChangeRowsProps {
  after: string;
  before: string | null;
  changes?: ReactNode;
  from: string;
  /** The period a correction names; null for a new period, which starts on `from`. */
  named: MasterRatePeriod | null;
}

/** The review's list: the rows before the rate, the amount, then the period or the start. */
function ChangeRows({ after, before, changes, from, named }: ChangeRowsProps) {
  return (
    <dl className="flex flex-col gap-4">
      {changes}
      <div className="flex flex-col gap-1">
        <dt className="text-muted-foreground text-xs">Amount</dt>
        <dd className="text-sm tabular-nums">{before === null ? after : `${before} → ${after}`}</dd>
      </div>
      {named === null ? (
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground text-xs">From</dt>
          <dd className="text-sm">
            {isFirstRateDate(from) ? "The start" : formatDisplayDate(from)}
          </dd>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground text-xs">Period</dt>
          <dd className="text-sm tabular-nums">{periodSpan(named)}</dd>
        </div>
      )}
    </dl>
  );
}
