"use client";

import { ArrowLeftIcon, LockKeyholeIcon, PlusIcon, UserRoundIcon } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ContractorAccountSummary } from "@/components/admin/contractor-account-summary";
import { ContractorHistory } from "@/components/admin/contractor-history";
import { ContractorManagerDialog } from "@/components/modals/contractor-manager-dialog";
import { useContractorData } from "@/components/providers/contractor-data-provider";
import { useRole } from "@/components/providers/role-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { LoadingAction } from "@/components/shared/loading-action";
import { ContractorEditorSheet } from "@/components/sheets/contractor-editor-sheet";
import { ContractorPaymentSheet } from "@/components/sheets/contractor-payment-sheet";
import { ContractorDetailTables } from "@/components/tables/contractor-detail-tables";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { useSessionState } from "@/hooks/use-session-state";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { MasterRecord } from "@/lib/masters/master-data";
import { contractorMonthSchema, contractorTabSchema } from "@/lib/validations/session-state";
import type { ContractorPayment } from "@/types/contractor";

export function ContractorManager() {
  const { role } = useRole();
  const { isLoading, loadError, retry } = useContractorData();
  if (role !== "admin")
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LockKeyholeIcon />
          </EmptyMedia>
          <EmptyTitle>Admin access required</EmptyTitle>
          <EmptyDescription>
            Master data is maintained by admins. Use the factory sections to create operational
            entries.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  return <ContractorWorkspace loadError={loadError} loading={isLoading} onRetry={retry} />;
}

function ContractorWorkspace({
  loadError,
  loading,
  onRetry,
}: {
  loadError: string | null;
  loading: boolean;
  onRetry: () => void;
}) {
  const { role } = useRole();
  const {
    contractors,
    deletePayment: deletePaymentRecord,
    ledger: buildLedger,
    saveContractor,
    savePayment: savePaymentRecord,
    saving,
  } = useContractorData();
  const activeContractor = contractors.find((item) => !item.contractor?.archivedOn) ?? null;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useSessionState(
    SESSION_STATE_KEYS.contractorsTab,
    contractorTabSchema,
    "ledger"
  );
  const workspaceRef = useRef<HTMLDivElement>(null);
  const accountHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusAccount = useRef<boolean>(false);
  const [editing, setEditing] = useState<MasterRecord | null | undefined>(undefined);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentDraftCycle, setPaymentDraftCycle] = useState(0);
  const [editingPayment, setEditingPayment] = useState<ContractorPayment | null>(null);
  const [deletingPayment, setDeletingPayment] = useState<ContractorPayment | null>(null);
  const [month, setMonth] = useSessionState(
    SESSION_STATE_KEYS.contractorsMonth,
    contractorMonthSchema,
    null
  );
  const selected = contractors.find((item) => item.id === selectedId) ?? activeContractor;
  useEffect(() => {
    const shouldFocus = focusAccount.current;
    focusAccount.current = false;
    if (selected && shouldFocus) accountHeadingRef.current?.focus();
  }, [selected]);
  const ledger = useMemo(() => (selected ? buildLedger(selected) : null), [selected, buildLedger]);
  const addContractor = useCallback(() => setEditing(null), []);
  const closeEditor = useCallback(() => setEditing(undefined), []);
  const selectContractor = useCallback(
    (id: string) => {
      focusAccount.current = true;
      setMonth(null);
      setTab("ledger");
      setSelectedId(id);
      workspaceRef.current?.scrollTo({ top: 0 });
    },
    [setMonth, setTab]
  );
  const showActiveContractor = useCallback(() => {
    focusAccount.current = true;
    setMonth(null);
    setTab("ledger");
    setSelectedId(null);
  }, [setMonth, setTab]);
  const changeTab = useCallback(
    (value: unknown) => {
      const parsed = contractorTabSchema.safeParse(value);
      if (parsed.success) setTab(parsed.data);
    },
    [setTab]
  );
  const openPayment = useCallback(() => {
    setEditingPayment(null);
    setPaymentDraftCycle((cycle) => cycle + 1);
    setPaymentOpen(true);
  }, []);
  const closePayment = useCallback(() => {
    setPaymentOpen(false);
    setEditingPayment(null);
  }, []);
  const editPayment = useCallback((payment: ContractorPayment) => {
    setEditingPayment(payment);
    setPaymentDraftCycle((cycle) => cycle + 1);
    setPaymentOpen(true);
  }, []);
  const deletePaymentRequest = useCallback(
    (payment: ContractorPayment) => setDeletingPayment(payment),
    []
  );
  const closeDeletePayment = useCallback(() => setDeletingPayment(null), []);
  const editSelected = useCallback(() => {
    if (selected) setEditing(selected);
  }, [selected]);
  const changeMonth = useCallback((value: string) => setMonth(value), [setMonth]);

  const saveMaster = useCallback(
    async (record: MasterRecord) => {
      if (role !== "admin" || saving) return;
      const result = await saveContractor(record, { existing: Boolean(editing) });
      if ("error" in result) {
        toast.add({ title: result.error, type: "error" });
        return;
      }
      toast.add({ title: editing ? "Contractor updated" : "Contractor added", type: "success" });
      setSelectedId(result.id);
      if (!editing) {
        setMonth(null);
        setTab("ledger");
        workspaceRef.current?.scrollTo({ top: 0 });
      }
      setEditing(undefined);
    },
    [editing, role, saveContractor, saving, setMonth, setTab]
  );

  const savePayment = useCallback(
    async (payment: ContractorPayment) => {
      if (role !== "admin" || !selected || saving) return;
      const error = await savePaymentRecord(selected.id, payment);
      if (error) {
        toast.add({ title: error, type: "error" });
        return;
      }
      toast.add({
        title: editingPayment?.id === payment.id ? "Payment updated" : "Payment added",
        type: "success",
      });
      closePayment();
    },
    [closePayment, editingPayment?.id, role, savePaymentRecord, saving, selected]
  );

  const addRate = useCallback(
    async (rate: string, effectiveOn: string) => {
      if (role !== "admin" || !selected || saving) return false;
      const updated = {
        ...selected,
        contractor: {
          ...selected.contractor,
          payments: selected.contractor?.payments ?? [],
          rates: [
            ...(selected.contractor?.rates ?? []),
            { effectiveOn, id: createRecordId(), rate },
          ],
        },
      };
      const result = await saveContractor(updated, { existing: true });
      const error = "error" in result ? result.error : null;
      toast.add({ title: error ?? "Rate added", type: error ? "error" : "success" });
      return !error;
    },
    [role, saveContractor, saving, selected]
  );

  const removePayment = useCallback(async () => {
    if (role !== "admin" || !selected || !deletingPayment || saving) return;
    const error = await deletePaymentRecord(selected.id, deletingPayment.id);
    toast.add({ title: error ?? "Payment deleted", type: error ? "error" : "success" });
    if (!error) setDeletingPayment(null);
  }, [deletePaymentRecord, deletingPayment, role, saving, selected]);

  return (
    <section
      aria-label="Contractors"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <header className="erp-records-heading flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="sr-only flex flex-col gap-2 md:not-sr-only">
          <h1 className="font-heading font-semibold text-3xl tracking-tight">Contractors</h1>
        </div>
        <ContractorWorkspaceActions
          canChangeContractor={Boolean(activeContractor)}
          loadError={loadError}
          loading={loading}
          onAddPayment={openPayment}
          onChangeContractor={addContractor}
          selectedContractor={ledger ? selected : null}
        />
      </header>
      <div
        className="flex min-h-0 min-w-0 flex-col gap-5 md:flex-1 md:overflow-y-auto"
        ref={workspaceRef}
      >
        <ContractorWorkspaceBody loadError={loadError} loading={loading} onRetry={onRetry}>
          {selected && ledger ? (
            <>
              {selected.contractor?.archivedOn ? (
                <Button
                  className="min-h-11 w-fit md:min-h-8"
                  onClick={showActiveContractor}
                  variant="ghost"
                >
                  <ArrowLeftIcon data-icon="inline-start" />
                  {activeContractor ? "Back to active contractor" : "Back to contractor setup"}
                </Button>
              ) : null}
              <ContractorAccountSummary
                contractor={selected}
                headingRef={accountHeadingRef}
                ledger={ledger}
                onEdit={editSelected}
              />
              {ledger.issues.length ? (
                <Alert variant="destructive">
                  <AlertTitle>Ledger needs attention</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc pl-5">
                      {ledger.issues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              ) : null}
              <ContractorDetailTables
                contractor={selected}
                key={selected.id}
                ledger={ledger}
                month={month ?? undefined}
                onAddPayment={openPayment}
                onAddRate={addRate}
                onDeletePayment={deletePaymentRequest}
                onEditPayment={editPayment}
                onMonthSelect={changeMonth}
                onTabChange={changeTab}
                tab={tab}
              />
            </>
          ) : (
            <ContractorSetup hasHistory={contractors.length > 0} onAdd={addContractor} />
          )}
          <ContractorHistory
            contractors={contractors}
            onSelect={selectContractor}
            selectedId={selected?.id}
          />
        </ContractorWorkspaceBody>
      </div>
      <ContractorEditorSheet
        activeContractor={activeContractor}
        editingContractor={editing}
        onCancelContractor={closeEditor}
        onSaveContractor={saveMaster}
      />
      <ContractorPaymentSheet
        editingPayment={editingPayment}
        onCancelPayment={closePayment}
        onSavePayment={savePayment}
        paymentDraftCycle={paymentDraftCycle}
        paymentOpen={paymentOpen}
        selectedStartDate={selected?.values.startDate ?? ""}
      />
      <ContractorManagerDialog
        deletingPayment={deletingPayment}
        onCancelDeletePayment={closeDeletePayment}
        onDeletePayment={removePayment}
      />
    </section>
  );
}

interface ContractorWorkspaceBodyProps {
  children: ReactNode;
  loadError: string | null;
  loading: boolean;
  onRetry: () => void;
}

/** The account, ledger and history area; the page heading above it never waits. */
function ContractorWorkspaceBody({
  children,
  loadError,
  loading,
  onRetry,
}: ContractorWorkspaceBodyProps) {
  if (loading) {
    return (
      <div className="flex min-h-40 flex-1 flex-col" role="status">
        <span className="sr-only">Loading contractors</span>
        <Skeleton className="min-h-40 w-full flex-1" />
      </div>
    );
  }
  if (loadError) {
    return <DataAreaError message={loadError} onRetry={onRetry} retryLabel="Try again" />;
  }
  return <>{children}</>;
}

interface ContractorWorkspaceActionsProps {
  canChangeContractor: boolean;
  loadError: string | null;
  loading: boolean;
  onAddPayment: () => void;
  onChangeContractor: () => void;
  selectedContractor: MasterRecord | null;
}

function ContractorWorkspaceActions({
  canChangeContractor,
  loadError,
  loading,
  onAddPayment,
  onChangeContractor,
  selectedContractor,
}: ContractorWorkspaceActionsProps) {
  const failed = Boolean(loadError);
  if (!(canChangeContractor || selectedContractor || loading || failed)) return null;
  return (
    <div className="erp-record-actions ml-auto flex gap-2">
      {selectedContractor || loading || failed ? (
        <div className="erp-mobile-only">
          <LoadingAction
            aria-label="Add payment"
            className="erp-new-record-action"
            disabled={failed || Boolean(selectedContractor?.contractor?.closedOn)}
            loading={loading}
            onClick={onAddPayment}
          >
            <PlusIcon data-icon="inline-start" />
            <span className="erp-new-record-label">Add payment</span>
          </LoadingAction>
        </div>
      ) : null}
      {canChangeContractor || loading || failed ? (
        <LoadingAction
          className="erp-secondary-record-action min-h-11 md:min-h-8"
          disabled={failed}
          loading={loading}
          onClick={onChangeContractor}
          variant="outline"
        >
          Change contractor
        </LoadingAction>
      ) : null}
    </div>
  );
}

interface ContractorSetupProps {
  hasHistory: boolean;
  onAdd: () => void;
}

function ContractorSetup({ hasHistory, onAdd }: ContractorSetupProps) {
  return (
    <Empty className="flex-none border bg-card py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UserRoundIcon />
        </EmptyMedia>
        <EmptyTitle>{hasHistory ? "No active contractor" : "Add your first contractor"}</EmptyTitle>
        <EmptyDescription>
          Set a start date and rate to track production earnings and payments.
          {hasHistory
            ? " Previous accounts remain available below."
            : " Only one contractor is active at a time."}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="contents md:flex">
        <Button
          aria-label={hasHistory ? "Add contractor" : "Add your first contractor"}
          className="erp-new-record-action"
          onClick={onAdd}
        >
          <PlusIcon data-icon="inline-start" />
          <span className="erp-new-record-label">
            {hasHistory ? "Add contractor" : "Add your first contractor"}
          </span>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
