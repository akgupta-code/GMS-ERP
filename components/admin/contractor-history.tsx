"use client";

import { format, isValid, parseISO } from "date-fns";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { type SyntheticEvent, useCallback, useMemo } from "react";
import { useContractorData } from "@/components/providers/contractor-data-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { useSessionState } from "@/hooks/use-session-state";
import type { MasterRecord } from "@/lib/masters/master-data";
import { contractorHistoryOpenSchema } from "@/lib/validations/session-state";

interface ContractorHistoryProps {
  contractors: MasterRecord[];
  onSelect: (id: string) => void;
  selectedId?: string;
}

export function ContractorHistory({ contractors, onSelect, selectedId }: ContractorHistoryProps) {
  const { ledger: buildLedger } = useContractorData();
  const [open, setOpen] = useSessionState(
    SESSION_STATE_KEYS.contractorsHistory,
    contractorHistoryOpenSchema,
    false
  );
  const changeOpen = useCallback(
    (event: SyntheticEvent<HTMLDetailsElement>) => setOpen(event.currentTarget.open),
    [setOpen]
  );
  const previous = useMemo(
    () =>
      contractors
        .filter((contractor) => contractor.contractor?.archivedOn)
        .toSorted((a, b) =>
          (b.contractor?.archivedOn ?? "").localeCompare(a.contractor?.archivedOn ?? "")
        )
        .map((contractor) => ({ contractor, ledger: buildLedger(contractor) })),
    [buildLedger, contractors]
  );
  if (!previous.length) return null;
  const unsettled = previous.filter(({ ledger }) => ledger.balance !== 0 || ledger.issues.length);
  return (
    <details className="group/history shrink-0 border bg-card" onToggle={changeOpen} open={open}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 font-medium text-sm">
          Previous contractors ({previous.length})
        </span>
        {unsettled.length ? (
          <span className="text-muted-foreground text-xs">{unsettled.length} unsettled</span>
        ) : null}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 shrink-0 group-open/history:rotate-180"
        />
      </summary>
      <ul aria-label="Previous contractors" className="divide-y border-t">
        {previous.map(({ contractor, ledger }) => (
          <ContractorHistoryRow
            balance={ledger.balance}
            contractor={contractor}
            hasIssues={ledger.issues.length > 0}
            key={contractor.id}
            onSelect={onSelect}
            selected={contractor.id === selectedId}
          />
        ))}
      </ul>
    </details>
  );
}

interface ContractorHistoryRowProps {
  balance: number;
  contractor: MasterRecord;
  hasIssues: boolean;
  onSelect: (id: string) => void;
  selected: boolean;
}

function ContractorHistoryRow({
  balance,
  contractor,
  hasIssues,
  onSelect,
  selected,
}: ContractorHistoryRowProps) {
  const select = useCallback(() => onSelect(contractor.id), [contractor.id, onSelect]);
  return (
    <li>
      <Button
        aria-current={selected ? "true" : undefined}
        aria-label={`View ${contractor.values.name} ledger`}
        className="h-auto min-h-16 w-full justify-start gap-3 whitespace-normal px-4 py-4 text-left"
        onClick={select}
        variant={selected ? "secondary" : "ghost"}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="wrap-break-word">{contractor.values.name}</span>
              <Badge variant="outline">
                {contractor.contractor?.closedOn ? "Settled" : "Inactive"}
              </Badge>
            </span>
            <span className="text-muted-foreground text-xs">
              Started {displayDate(contractor.values.startDate)} · Inactive from{" "}
              {displayDate(contractor.contractor?.archivedOn ?? "")}
            </span>
          </span>
          <span className="flex shrink-0 flex-col gap-1 sm:w-48 sm:items-end sm:text-right">
            <span className="text-muted-foreground text-xs">
              {balanceLabel(balance, hasIssues)}
            </span>
            <span className="tabular-nums">
              {hasIssues ? "Review ledger" : money(Math.abs(balance))}
            </span>
          </span>
        </span>
        <span className="flex w-5 shrink-0 justify-end">
          <ChevronRightIcon aria-hidden="true" />
        </span>
      </Button>
    </li>
  );
}

function balanceLabel(balance: number, hasIssues: boolean): string {
  if (hasIssues) return "Balance incomplete";
  if (balance < 0) return "Paid in advance";
  if (balance === 0) return "No balance due";
  return "Outstanding balance";
}

function displayDate(value: string): string {
  const date = parseISO(value);
  return isValid(date) ? format(date, "d MMM yyyy") : value || "Not set";
}

function money(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    currency: "INR",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(value);
}
