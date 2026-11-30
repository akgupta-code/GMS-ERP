"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { MASTERS_BASE_PATH } from "@/constants/erp-navigation";
import { errorMessage } from "@/utils/error-message";
import { mapById } from "@/utils/map-by-id";
import {
  contractorToMasterRecord,
  masterRecordToContractorInput,
  masterRecordToContractorPaymentInput,
} from "@/lib/mappers/master-contractor";
import type { MasterRecord } from "@/lib/masters/master-data";
import { useContractorLedgers } from "@/queries/contractors/use-contractor-ledgers";
import { useContractors } from "@/queries/contractors/use-contractors";
import { useDeleteContractorPayment } from "@/queries/contractors/use-delete-contractor-payment";
import { useSaveContractor } from "@/queries/contractors/use-save-contractor";
import { useSaveContractorPayment } from "@/queries/contractors/use-save-contractor-payment";
import type { ContractorLedger, ContractorPayment } from "@/types/contractor";

export type ContractorSaveResult = { error: string } | { id: string };

/**
 * The contractor page is not the generic master category view: it owns one cumulative account,
 * effective-dated rates, payments, and a ledger.
 */
export interface ContractorDataContextValue {
  contractors: MasterRecord[];
  deletePayment: (contractorId: string, paymentId: string) => Promise<string | null>;
  isLoading: boolean;
  /** Ledger for one account, including earnings from the factory records. */
  ledger: (contractor: MasterRecord) => ContractorLedger;
  loadError: string | null;
  retry: () => void;
  saveContractor: (
    record: MasterRecord,
    options: { existing: boolean }
  ) => Promise<ContractorSaveResult>;
  savePayment: (contractorId: string, payment: ContractorPayment) => Promise<string | null>;
  /** True while a save is in flight. */
  saving: boolean;
}

const ContractorDataContext = createContext<ContractorDataContextValue | null>(null);

/**
 * The contractor route reads only its own list; other root pages request nothing here. The lot
 * route also needs it, because the estimated landed cost prices each admission at the
 * contractor rate covering its production date.
 */
const contractorsPath = `${MASTERS_BASE_PATH}/contractors`;
const lotsPath = "/lots";

/** A contractor without a ledger read yet: the account's own figures are all zero. */
const EMPTY_LEDGER: ContractorLedger = {
  balance: 0,
  issues: [],
  months: [],
  totalEarned: 0,
  totalPaid: 0,
};

interface ContractorDataProviderProps {
  children: ReactNode;
  userId: string;
}

/**
 * The contractor provider. The ledger comes from `get_contractor_ledger()`, one read of every
 * account's months, so no factory list is walked here.
 */
export function ContractorDataProvider({ children, userId }: ContractorDataProviderProps) {
  const pathname = usePathname();
  const { role } = useRole();
  // The master directory counts contractors and adds one from its own card; an employee's
  // directory is the access panel, so it reads nothing.
  const directory = pathname === MASTERS_BASE_PATH && role === "admin";
  // Inventory reads the ledger only for the admin landed-cost section, so an employee's
  // lot page must not request the admin-only contractor list.
  const enabled =
    directory ||
    pathname === contractorsPath ||
    (role === "admin" && pathname.startsWith(lotsPath));
  // The ledger is the contractor page's own read; no other route renders it.
  const ledgerEnabled = role === "admin" && pathname === contractorsPath;
  const query = useContractors(userId, enabled);
  const ledgerQuery = useContractorLedgers(userId, ledgerEnabled);
  const saveContractorMutation = useSaveContractor(userId);
  const savePaymentMutation = useSaveContractorPayment(userId);
  const deletePaymentMutation = useDeleteContractorPayment(userId);

  const { data, refetch } = query;
  const { data: ledgers, refetch: refetchLedger } = ledgerQuery;
  const byId = useMemo(() => mapById(data), [data]);
  const contractors = useMemo(() => (data ?? []).map(contractorToMasterRecord), [data]);
  const saveAsync = saveContractorMutation.mutateAsync;
  const savePaymentAsync = savePaymentMutation.mutateAsync;
  const deletePaymentAsync = deletePaymentMutation.mutateAsync;

  const ledger = useCallback(
    (contractor: MasterRecord): ContractorLedger => ledgers?.[contractor.id] ?? EMPTY_LEDGER,
    [ledgers]
  );

  const save = useCallback(
    async (
      record: MasterRecord,
      { existing }: { existing: boolean }
    ): Promise<ContractorSaveResult> => {
      const current = byId.get(record.id);
      if (existing && !current) {
        return { error: "This contractor no longer exists. Reload and try again." };
      }
      const activeId = existing
        ? null
        : (data?.find((contractor) => contractor.archivedOn === null)?.id ?? null);
      try {
        const savedId = await saveAsync({
          id: existing ? record.id : null,
          values: masterRecordToContractorInput(record, current, activeId),
        });
        await refetch().catch(() => undefined);
        return { id: existing ? record.id : savedId };
      } catch (saveError) {
        await refetch().catch(() => undefined);
        return { error: errorMessage(saveError, "Contractor could not be saved.") };
      }
    },
    [byId, data, refetch, saveAsync]
  );

  const savePayment = useCallback(
    async (contractorId: string, payment: ContractorPayment): Promise<string | null> => {
      const current = byId.get(contractorId);
      if (!current) {
        return "This contractor no longer exists. Reload and try again.";
      }
      const existingPayment = current.payments.some((item) => item.id === payment.id);
      try {
        await savePaymentAsync({
          contractorId,
          paymentId: existingPayment ? payment.id : null,
          values: masterRecordToContractorPaymentInput(payment, current.version),
        });
        await refetch().catch(() => undefined);
        return null;
      } catch (saveError) {
        await refetch().catch(() => undefined);
        return errorMessage(saveError, "Payment could not be saved.");
      }
    },
    [byId, refetch, savePaymentAsync]
  );

  const deletePayment = useCallback(
    async (contractorId: string, paymentId: string): Promise<string | null> => {
      const current = byId.get(contractorId);
      if (!current) {
        return "This contractor no longer exists. Reload and try again.";
      }
      try {
        await deletePaymentAsync({ contractorId, paymentId, version: current.version });
        await refetch().catch(() => undefined);
        return null;
      } catch (deleteError) {
        await refetch().catch(() => undefined);
        return errorMessage(deleteError, "Payment could not be deleted.");
      }
    },
    [byId, deletePaymentAsync, refetch]
  );

  const retry = useCallback(() => {
    refetch().catch(() => undefined);
    if (ledgerEnabled) {
      refetchLedger().catch(() => undefined);
    }
  }, [ledgerEnabled, refetch, refetchLedger]);

  const contractorLoadError =
    query.error === null ? null : errorMessage(query.error, "Contractors could not be loaded.");
  const ledgerLoadError =
    ledgerQuery.error === null
      ? null
      : errorMessage(ledgerQuery.error, "Contractor earnings could not be loaded.");
  const loadError = contractorLoadError ?? (ledgerEnabled ? ledgerLoadError : null);

  const value = useMemo<ContractorDataContextValue>(
    () => ({
      contractors,
      deletePayment,
      isLoading: enabled && (query.isPending || (ledgerEnabled && ledgerQuery.isPending)),
      ledger,
      loadError,
      retry,
      saveContractor: save,
      savePayment,
      saving:
        saveContractorMutation.isPending ||
        savePaymentMutation.isPending ||
        deletePaymentMutation.isPending,
    }),
    [
      contractors,
      deletePayment,
      enabled,
      ledger,
      ledgerEnabled,
      ledgerQuery.isPending,
      loadError,
      query.isPending,
      retry,
      save,
      savePayment,
      saveContractorMutation.isPending,
      savePaymentMutation.isPending,
      deletePaymentMutation.isPending,
    ]
  );

  return <ContractorDataContext value={value}>{children}</ContractorDataContext>;
}

export function useContractorData(): ContractorDataContextValue {
  const context = useContext(ContractorDataContext);
  if (!context) {
    throw new Error("useContractorData must be used within a contractor data provider.");
  }
  return context;
}
