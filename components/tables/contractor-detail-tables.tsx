"use client";

import { ClipboardListIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { type ReactNode, useCallback } from "react";
import { ContractorRateForm } from "@/components/forms/main/contractor-rate-form";
import { ContractorLedgerTable } from "@/components/tables/contractor-ledger-table";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { ContractorLedger, ContractorPayment, ContractorRate } from "@/types/contractor";

interface ContractorDetailTablesProps {
  contractor: MasterRecord;
  ledger: ContractorLedger;
  month?: string;
  onAddPayment: () => void;
  onAddRate: (rate: string, effectiveOn: string) => boolean | Promise<boolean>;
  onDeletePayment: (payment: ContractorPayment) => void;
  onEditPayment: (payment: ContractorPayment) => void;
  onMonthSelect: (month: string) => void;
  onTabChange: (value: unknown) => void;
  tab: string;
}

export function ContractorDetailTables({
  contractor,
  ledger,
  month,
  onAddPayment,
  onAddRate,
  onDeletePayment,
  onEditPayment,
  onMonthSelect,
  onTabChange,
  tab,
}: ContractorDetailTablesProps) {
  const activeMonth = ledger.months.find((item) => item.month === month) ?? ledger.months.at(-1);
  return (
    <Tabs className="min-w-0 flex-none gap-5" onValueChange={onTabChange} value={tab}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList
          aria-label="Contractor records"
          className="grid h-auto! w-full shrink-0 grid-cols-3 sm:w-fit [&>button]:min-h-11 md:[&>button]:min-h-8"
        >
          <TabsTrigger className="flex-none px-3" value="ledger">
            Monthly ledger
          </TabsTrigger>
          <TabsTrigger className="flex-none px-3" value="payments">
            Payments
          </TabsTrigger>
          <TabsTrigger className="flex-none px-3" value="rates">
            Rate history
          </TabsTrigger>
        </TabsList>
        <Button
          aria-label="Add payment"
          className="erp-desktop-only ml-auto"
          disabled={Boolean(contractor.contractor?.closedOn)}
          onClick={onAddPayment}
        >
          <PlusIcon data-icon="inline-start" />
          <span>Add payment</span>
        </Button>
      </div>
      <TabsContent className="min-w-0" value="ledger">
        {ledger.months.length ? (
          <ContractorLedgerTable
            activeMonth={activeMonth}
            months={ledger.months}
            onMonthSelect={onMonthSelect}
          />
        ) : (
          <ContractorEmptyState icon={<ClipboardListIcon />} title="No ledger entries yet">
            Production added to inventory during this contractor's working period appears here.
          </ContractorEmptyState>
        )}
      </TabsContent>
      <TabsContent className="min-w-0" value="payments">
        {contractor.contractor?.payments.length ? (
          <>
            <div className="erp-desktop-only erp-embedded-table flex min-h-0 min-w-0 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto">
              <Table tableId="contractor-payments">
                <TableCaption className="sr-only">Contractor payments</TableCaption>
                <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)] [&_th]:font-semibold [&_th]:text-xs">
                  <TableRow>
                    <TableHead className="pl-4">Payment date</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="w-24 pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contractor.contractor.payments.toReversed().map((payment) => (
                    <ContractorPaymentRow
                      key={payment.id}
                      onDelete={onDeletePayment}
                      onEdit={onEditPayment}
                      payment={payment}
                      readOnly={Boolean(contractor.contractor?.closedOn)}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="erp-mobile-only">
              <div className="flex flex-col gap-3">
                {contractor.contractor.payments.toReversed().map((payment) => (
                  <ContractorPaymentMobileRow
                    key={payment.id}
                    onDelete={onDeletePayment}
                    onEdit={onEditPayment}
                    payment={payment}
                    readOnly={Boolean(contractor.contractor?.closedOn)}
                  />
                ))}
              </div>
            </div>
          </>
        ) : (
          <ContractorEmptyState title="No payments recorded" />
        )}
      </TabsContent>
      <TabsContent className="min-w-0" value="rates">
        <div className="erp-embedded-table flex min-h-0 min-w-0 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto">
          <Table tableId="contractor-rate-history">
            <TableCaption className="sr-only">Contractor rate history</TableCaption>
            <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)] [&_th]:font-semibold [&_th]:text-xs">
              <TableRow>
                <TableHead className="pl-4">Effective on</TableHead>
                <TableHead className="pr-4 text-right">Rate / sq. ft.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contractor.contractor?.rates.toReversed().map((rate) => (
                <RateRow key={rate.id} rate={rate} />
              ))}
            </TableBody>
          </Table>
        </div>
        {contractor.contractor?.archivedOn ? null : (
          <ContractorRateForm
            key={contractor.id}
            onSave={onAddRate}
            startDate={contractor.values.startDate}
          />
        )}
      </TabsContent>
    </Tabs>
  );
}

interface ContractorPaymentRowProps {
  onDelete: (payment: ContractorPayment) => void;
  onEdit: (payment: ContractorPayment) => void;
  payment: ContractorPayment;
  readOnly: boolean;
}
function ContractorPaymentRow({ onDelete, onEdit, payment, readOnly }: ContractorPaymentRowProps) {
  return (
    <TableRow>
      <TableCell className="py-2.5 pl-4 tabular-nums">{payment.date}</TableCell>
      <TableCell className="wrap-break-word max-w-80 whitespace-normal py-2.5">
        {payment.notes || "—"}
      </TableCell>
      <TableCell className="py-2.5 text-right tabular-nums">{money(payment.amount)}</TableCell>
      <TableCell className="py-2.5 pr-4">
        <ContractorPaymentActions
          onDelete={onDelete}
          onEdit={onEdit}
          payment={payment}
          readOnly={readOnly}
        />
      </TableCell>
    </TableRow>
  );
}

interface ContractorPaymentMobileRowProps extends ContractorPaymentRowProps {}

function ContractorPaymentMobileRow({
  onDelete,
  onEdit,
  payment,
  readOnly,
}: ContractorPaymentMobileRowProps) {
  return (
    <article className="flex min-w-0 flex-col gap-3 border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-sm tabular-nums">{money(payment.amount)}</h3>
        <span className="text-muted-foreground tabular-nums">{payment.date}</span>
      </div>
      <p className="wrap-break-word text-muted-foreground">{payment.notes || "—"}</p>
      <ContractorPaymentActions
        onDelete={onDelete}
        onEdit={onEdit}
        payment={payment}
        readOnly={readOnly}
      />
    </article>
  );
}

interface ContractorPaymentActionsProps extends ContractorPaymentRowProps {}

function ContractorPaymentActions({
  onDelete,
  onEdit,
  payment,
  readOnly,
}: ContractorPaymentActionsProps) {
  const edit = useCallback(() => onEdit(payment), [onEdit, payment]);
  const remove = useCallback(() => onDelete(payment), [onDelete, payment]);
  if (readOnly) return <span className="text-muted-foreground text-xs">Closed</span>;
  return (
    <div className="flex justify-end gap-1">
      <Button
        aria-label={`Edit payment ${payment.date}`}
        onClick={edit}
        size="icon-sm"
        variant="ghost"
      >
        <PencilIcon />
      </Button>
      <Button
        aria-label={`Delete payment ${payment.date}`}
        onClick={remove}
        size="icon-sm"
        variant="ghost"
      >
        <Trash2Icon />
      </Button>
    </div>
  );
}

interface RateRowProps {
  rate: ContractorRate;
}
function RateRow({ rate }: RateRowProps) {
  return (
    <TableRow>
      <TableCell className="py-2.5 pl-4 tabular-nums">{rate.effectiveOn}</TableCell>
      <TableCell className="py-2.5 pr-4 text-right tabular-nums">{money(rate.rate)}</TableCell>
    </TableRow>
  );
}

interface ContractorEmptyStateProps {
  children?: ReactNode;
  icon?: ReactNode;
  title: string;
}

function ContractorEmptyState({ children, icon, title }: ContractorEmptyStateProps) {
  return (
    <Empty className="border bg-card">
      <EmptyHeader>
        {icon ? <EmptyMedia variant="icon">{icon}</EmptyMedia> : null}
        <EmptyTitle>{title}</EmptyTitle>
        {children ? <EmptyDescription>{children}</EmptyDescription> : null}
      </EmptyHeader>
    </Empty>
  );
}
function money(value: number | string): string {
  return new Intl.NumberFormat("en-IN", {
    currency: "INR",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(Number(value));
}
