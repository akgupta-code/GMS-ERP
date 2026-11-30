"use client";

import { format, isValid, parseISO } from "date-fns";
import { CalendarDaysIcon, PencilIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getContractorCurrentRate } from "@/lib/masters/contractors";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { ContractorLedger } from "@/types/contractor";

interface ContractorAccountSummaryProps {
  contractor: MasterRecord;
  headingRef: Ref<HTMLHeadingElement>;
  ledger: ContractorLedger;
  onEdit: () => void;
}

export function ContractorAccountSummary({
  contractor,
  headingRef,
  ledger,
  onEdit,
}: ContractorAccountSummaryProps) {
  const currentRate = getContractorCurrentRate(contractor);
  const inactive = Boolean(contractor.contractor?.archivedOn);
  return (
    <article
      aria-labelledby="contractor-contact-name"
      className="flex min-w-0 shrink-0 flex-col border bg-card"
    >
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              className="wrap-break-word font-heading font-semibold text-xl tracking-tight"
              id="contractor-contact-name"
              ref={headingRef}
              tabIndex={-1}
            >
              {contractor.values.name}
            </h2>
            <Badge variant={inactive ? "outline" : "secondary"}>
              {contractorStatus(contractor)}
            </Badge>
          </div>
          {inactive ? (
            <p className="text-muted-foreground text-sm">
              {contractorAccountDescription(contractor)}
            </p>
          ) : null}
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground text-sm">
            <div className="flex min-w-0 items-center gap-2">
              <dt className="flex items-center gap-2">
                <CalendarDaysIcon aria-hidden="true" className="size-3.5 shrink-0" />
                Started
              </dt>
              <dd className="wrap-break-word min-w-0">
                <time dateTime={contractor.values.startDate}>
                  {contractorStartDate(contractor.values.startDate)}
                </time>
              </dd>
            </div>
          </dl>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            aria-label="Edit contractor details"
            className="min-h-11 md:min-h-8"
            disabled={inactive}
            onClick={onEdit}
            variant="outline"
          >
            <PencilIcon data-icon="inline-start" />
            Edit details
          </Button>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-px border-t bg-border md:grid-cols-4">
        <Summary
          label={inactive ? "Final rate / sq. ft." : "Rate / sq. ft."}
          value={currentRate ? money(currentRate.rate) : "Not set"}
        >
          {currentRate ? (
            <span className="text-muted-foreground text-xs">
              Effective {contractorStartDate(currentRate.effectiveOn)}
            </span>
          ) : null}
        </Summary>
        <Summary label={ledgerBalanceLabel(ledger)} value={money(Math.abs(ledger.balance))} />
        <Summary label="Total earned" value={money(ledger.totalEarned)} />
        <Summary label="Total paid" value={money(ledger.totalPaid)} />
      </dl>
    </article>
  );
}

interface SummaryProps {
  children?: ReactNode;
  label: string;
  value: string;
}

function Summary({ children, label, value }: SummaryProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 bg-card px-5 py-4">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="wrap-break-word font-medium text-lg tabular-nums">{value}</dd>
      {children ? (
        <dd className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {children}
        </dd>
      ) : null}
    </div>
  );
}

function ledgerBalanceLabel(ledger: ContractorLedger): string {
  if (ledger.issues.length) return "Balance · incomplete";
  if (ledger.balance < 0) return "Paid in advance";
  if (ledger.balance === 0) return "Cleared";
  return "Outstanding balance";
}

function contractorStatus(contractor: MasterRecord): string {
  if (contractor.contractor?.closedOn) return "Settled";
  return contractor.contractor?.archivedOn ? "Inactive" : "Active";
}

function contractorAccountDescription(contractor: MasterRecord): string {
  const settlement = contractor.contractor?.closedOn
    ? "Settled and closed"
    : "Earnings final; settlement balance retained";
  return `Inactive from ${contractorStartDate(contractor.contractor?.archivedOn)} · ${settlement}`;
}

function contractorStartDate(value = ""): string {
  const date = parseISO(value);
  return isValid(date) ? format(date, "d MMM yyyy") : value || "Not set";
}

function money(value: number | string): string {
  return new Intl.NumberFormat("en-IN", {
    currency: "INR",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(Number(value));
}
