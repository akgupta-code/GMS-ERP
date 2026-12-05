"use client";

import { type ReactNode, useEffect, useRef } from "react";
import type { MasterRateFlow } from "@/hooks/use-master-rate-flow";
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
function reviewFacts(summary: MasterRateSummary, flow: MasterRateFlow): ReviewFacts {
  const { action, effectiveOn, rate } = summary.input;
  const named = flow.mode !== null && flow.mode.action !== "add" ? flow.mode.period : null;
  let before: string | null = named?.rate ?? null;
  if (action === "add") {
    before = effectiveOn ? (rateOn(flow.periods, effectiveOn)?.rate ?? null) : null;
  }
  const from = action === "remove" ? (named?.effectiveOn ?? "") : (effectiveOn ?? "");
  return {
    after: rate,
    before,
    from,
    period: named,
    removal: action === "remove",
  };
}

interface MasterRateReviewProps {
  /** Rows that come before the rate rows, e.g. an identity change saved with the rate. */
  changes?: ReactNode;
  flow: MasterRateFlow;
  /** The heading: "Confirm rate change", "Confirm changes", or "Confirm removal" for a removal. */
  title?: string;
}

/**
 * The review of a change, in the sheet: the amount from → to, then "From" for a new period or
 * "Period" for a correction; a removal names the amount and its span. The two sentences follow.
 */
export function MasterRateReview({ changes, flow, title }: MasterRateReviewProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { summary } = flow;
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  if (summary === null) {
    return null;
  }
  const facts = reviewFacts(summary, flow);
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
      <div className="flex flex-col gap-1 text-muted-foreground text-sm">
        <p>{formatMasterRepriceSentence(summary)}</p>
        <p>{formatMasterSoldSlabSentence(summary)}</p>
      </div>
    </div>
  );
}

interface RemovalLineProps {
  before: string | null;
  named: MasterRatePeriod | null;
}

/** A removal's one line: "Remove ₹550.00 · 01 Nov 2026 – 04 Dec 2026". */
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
