"use client";

import { format, parseISO } from "date-fns";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ContractorLedgerMonth } from "@/types/contractor";

interface ContractorLedgerTableProps {
  activeMonth?: ContractorLedgerMonth;
  months: ContractorLedgerMonth[];
  onMonthSelect: (month: string) => void;
}

export function ContractorLedgerTable({
  activeMonth,
  months,
  onMonthSelect,
}: ContractorLedgerTableProps) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav
        aria-label="Ledger months"
        className="max-h-64 divide-y overflow-y-auto border bg-card lg:max-h-[32rem]"
      >
        {months.toReversed().map((month) => (
          <MonthButton
            active={month.month === activeMonth?.month}
            key={month.month}
            month={month}
            onMonthSelect={onMonthSelect}
          />
        ))}
      </nav>
      {activeMonth ? <ContractorMonthDetail month={activeMonth} /> : null}
    </div>
  );
}

interface MonthButtonProps {
  active: boolean;
  month: ContractorLedgerMonth;
  onMonthSelect: (month: string) => void;
}
function MonthButton({ active, month, onMonthSelect }: MonthButtonProps) {
  const select = useCallback(() => onMonthSelect(month.month), [month.month, onMonthSelect]);
  return (
    <Button
      aria-current={active ? "date" : undefined}
      className="flex h-auto w-full justify-between gap-3 px-4 py-3"
      onClick={select}
      type="button"
      variant={active ? "secondary" : "ghost"}
    >
      <span>{formatLedgerMonth(month.month)}</span>
      <span className="tabular-nums">{money(month.closingBalance)}</span>
    </Button>
  );
}

interface ContractorMonthDetailProps {
  month: ContractorLedgerMonth;
}
function ContractorMonthDetail({ month }: ContractorMonthDetailProps) {
  return (
    <section
      aria-label={`${formatLedgerMonth(month.month)} ledger details`}
      className="flex min-w-0 flex-col gap-4 border bg-card p-5"
    >
      <h3 className="font-heading font-semibold text-base">
        {formatLedgerMonth(month.month)} details
      </h3>
      {month.finalized ? (
        <p className="text-muted-foreground text-xs">
          Earnings finalized through {month.through}. Later dispatches do not change this period.
        </p>
      ) : null}
      <dl className="flex flex-col divide-y">
        <LedgerTotal label="Carried forward" value={money(month.carriedBalance)} />
        <LedgerTotal label="Production area" value={area(month.productionSqft)} />
        <LedgerTotal label="Dispatched from this period" value={area(month.dispatchedSqft)} />
        <LedgerTotal label="Undispatched area" value={area(month.undispatchedSqft)} />
        <LedgerTotal label="Undispatched value at full rate" value={money(month.productionGross)} />
        <LedgerTotal
          label="20% undispatched deduction"
          value={`−${money(month.productionDeduction)}`}
        />
        <LedgerTotal label="Undispatched earned (80%)" value={money(month.productionAmount)} />
        <LedgerTotal label="Billed area from this period" value={area(month.salesSqft)} />
        <LedgerTotal label="Sales earned" value={money(month.salesAmount)} />
        <LedgerTotal emphasized label="Total earned" value={money(month.earned)} />
        <LedgerTotal label="Paid" value={`−${money(month.paid)}`} />
        <LedgerTotal
          emphasized
          label={month.closingBalance < 0 ? "Cumulative paid in advance" : "Cumulative balance"}
          value={money(Math.abs(month.closingBalance))}
        />
      </dl>
    </section>
  );
}

interface LedgerTotalProps {
  emphasized?: boolean;
  label: string;
  value: string;
}

function LedgerTotal({ emphasized, label, value }: LedgerTotalProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-baseline gap-4 py-2.5">
      <dt className={cn("text-muted-foreground", emphasized && "font-medium text-foreground")}>
        {label}
      </dt>
      <dd className={cn("wrap-break-word text-right tabular-nums", emphasized && "font-semibold")}>
        {value}
      </dd>
    </div>
  );
}

function area(value: number): string {
  return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)} sq. ft.`;
}
function money(value: number | string): string {
  return new Intl.NumberFormat("en-IN", {
    currency: "INR",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(Number(value));
}

function formatLedgerMonth(month: string): string {
  return format(parseISO(`${month}-01`), "MMM yyyy");
}
