"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import {
  LOTS_PATH,
  MASTER_CATEGORIES,
  MASTERS_BASE_PATH,
  PIECES_PATH,
  PROCESSING_PATH,
  SAWING_PATH,
} from "@/constants/erp-navigation";
import { EMPTY_RECORDS, type MasterCategorySource } from "@/hooks/masters/category";
import { useCarrierCategory } from "@/hooks/masters/use-carrier-category";
import { useConsumableCategory } from "@/hooks/masters/use-consumable-category";
import { useCustomerCategory } from "@/hooks/masters/use-customer-category";
import { useDressingCategory } from "@/hooks/masters/use-dressing-category";
import { useProcessingLineCategory } from "@/hooks/masters/use-processing-line-category";
import { useQuarryCategory } from "@/hooks/masters/use-quarry-category";
import { useSawingCategory } from "@/hooks/masters/use-sawing-category";
import { useTransportRateCategory } from "@/hooks/masters/use-transport-rate-category";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { contractorToMasterRecord } from "@/lib/mappers/master-contractor";
import {
  createEmptyMasterData,
  type MasterCategory,
  type MasterData,
  type MasterRecord,
} from "@/lib/masters/master-data";
import { useContractors } from "@/queries/contractors/use-contractors";
import { useMasterOptions } from "@/queries/master-options/use-master-options";
import { useProcessingOptions } from "@/queries/processing-options/use-processing-options";
import type { MasterSaveResult } from "@/types/master-data";

export interface MasterDataContextValue {
  data: MasterData;
  deleteRecord: (category: MasterCategory, record: MasterRecord) => Promise<string | null>;
  /** Reported per category so one failing list cannot block another category page. */
  isLoading: (category: MasterCategory) => boolean;
  isNumberingLocked: (record: MasterRecord) => boolean;
  isUsed: (category: MasterCategory, record: MasterRecord) => boolean;
  loadError: (category: MasterCategory) => string | null;
  records: FactoryRecords;
  retry: (category: MasterCategory) => void;
  saveRecord: (
    category: MasterCategory,
    record: MasterRecord,
    options: { existing: boolean }
  ) => Promise<MasterSaveResult>;
  usedColours: (record: MasterRecord) => string[];
}

const MasterDataContext = createContext<MasterDataContextValue | null>(null);

/** The integrated master category the root path shows, or null for any other page. */
function currentMasterCategory(pathname: string): MasterCategory | null {
  const prefix = `${MASTERS_BASE_PATH}/`;
  if (!pathname.startsWith(prefix)) {
    return null;
  }
  const [segment] = pathname.slice(prefix.length).split("/");
  return MASTER_CATEGORIES.find((category) => category === segment) ?? null;
}

const ADMIN_REQUIRED = "Administrator access is required.";

function optionRecord(id: string, name: string, colours?: string[]): MasterRecord {
  return { id, values: { name }, ...(colours ? { colours } : {}) };
}

/** Both option reads report a failed list the same way. */
function optionError(error: Error | null): string | null {
  if (error === null) return null;
  return error.message || "Master data could not be loaded.";
}

interface MasterDataProviderProps {
  children: ReactNode;
  userId: string;
}

/**
 * The master data provider. Each category module only requests what its page needs, so an
 * unavailable list cannot block an unrelated category.
 *
 * Employees cannot open the master pages, but the shared receiving form still needs quarry
 * and carrier names and must know whether a delivery charge exists. They read the
 * member-readable option list instead, which never carries a rate; the approved UI hides
 * every cost column for them.
 */
export function MasterDataProvider({ children, userId }: MasterDataProviderProps) {
  const pathname = usePathname();
  const { role } = useRole();
  const employee = role === "employee";
  const category = currentMasterCategory(pathname);
  // The root master directory shows the count of every category, so it loads all of them.
  const directory = pathname === MASTERS_BASE_PATH;
  const blocksStage = pathname.startsWith("/blocks");
  const lotsStage = pathname.startsWith(LOTS_PATH);
  const piecesStage = pathname.startsWith(PIECES_PATH);
  const processingStage = pathname.startsWith(PROCESSING_PATH);
  const sawingStage = pathname.startsWith(SAWING_PATH);
  // Each factory route loads only the lists its own forms and pages read. The lot form's cost
  // breakdown prices a lot from its blocks' purchase, transport, dressing, sawing and processing
  // rates, so the lots route reads every list those figures need.
  const needsQuarries =
    category === "quarries" || category === "transport" || directory || blocksStage || lotsStage;
  const needsCarriers =
    category === "carriers" || category === "transport" || directory || blocksStage || lotsStage;
  const needsTransportRates = category === "transport" || directory || blocksStage || lotsStage;
  const needsDressing =
    category === "dressing" || (!employee && directory) || piecesStage || lotsStage;
  const needsSawing = category === "sawing" || directory || sawingStage || lotsStage;
  const needsProcessing = category === "processing" || directory || processingStage || lotsStage;
  const needsStock = category === "stock" || directory || processingStage || lotsStage;
  const needsCustomers = category === "customers" || directory;
  const needsContractors = directory;

  // An employee's directory is the "Admin access required" panel, which reads no list.
  const optionsEnabled = employee && category === null && !directory;
  const options = useMasterOptions(userId, optionsEnabled);
  const processingOptions = useProcessingOptions(userId, optionsEnabled);
  const quarries = useQuarryCategory(userId, !employee && needsQuarries);
  const carriers = useCarrierCategory(userId, !employee && needsCarriers);

  const refreshCarriers = carriers.refresh;
  const refreshQuarries = quarries.refresh;
  const refreshParents = useCallback(async () => {
    await Promise.all([refreshCarriers(), refreshQuarries()]);
  }, [refreshCarriers, refreshQuarries]);

  const transportRates = useTransportRateCategory(
    userId,
    !employee && needsTransportRates,
    refreshParents
  );
  const sawing = useSawingCategory(userId, !employee && needsSawing);
  const processing = useProcessingLineCategory(userId, !employee && needsProcessing);
  // The dressing form needs the machine list (and, for admins, the live rate) on the pieces
  // stage. Employees read the machine names from the option list instead; this admin list is
  // refused to them, so it must not be requested.
  const dressing = useDressingCategory(userId, !employee && needsDressing);
  const consumables = useConsumableCategory(userId, !employee && needsStock);
  const customers = useCustomerCategory(userId, !employee && needsCustomers);
  // The directory counts contractors too; the contractor route owns its own provider, and the
  // shared query key means both read one request.
  const contractors = useContractors(userId, !employee && needsContractors);

  // A disabled React Query query stays `isPending`, so a page that waited on one would never
  // finish (the `/scrap` hard-load hang). `requested` mirrors the `enabled` flag of each
  // admin list, so a list this route never asked for reads as settled instead of loading.
  const requested = useMemo<Record<MasterCategory, boolean>>(
    () => ({
      carriers: !employee && needsCarriers,
      contractors: !employee && needsContractors,
      customers: !employee && needsCustomers,
      dressing: needsDressing,
      processing: !employee && needsProcessing,
      quarries: !employee && needsQuarries,
      sawing: !employee && needsSawing,
      stock: !employee && needsStock,
      transport: !employee && needsTransportRates,
    }),
    [
      employee,
      needsCarriers,
      needsContractors,
      needsCustomers,
      needsDressing,
      needsProcessing,
      needsQuarries,
      needsSawing,
      needsStock,
      needsTransportRates,
    ]
  );

  const categories = useMemo(
    (): Partial<Record<MasterCategory, MasterCategorySource>> => ({
      carriers,
      customers,
      dressing,
      processing,
      quarries,
      sawing,
      stock: consumables,
      transport: transportRates,
    }),
    [carriers, consumables, customers, dressing, processing, quarries, sawing, transportRates]
  );

  const optionQuarries = useMemo(
    () => (options.data?.quarries ?? []).map((row) => optionRecord(row.id, row.name, row.colours)),
    [options.data]
  );
  const optionCarriers = useMemo(
    () => (options.data?.carriers ?? []).map((row) => optionRecord(row.id, row.name)),
    [options.data]
  );
  const optionDressing = useMemo(
    () => (options.data?.dressingMachines ?? []).map((row) => optionRecord(row.id, row.name)),
    [options.data]
  );
  const optionSawing = useMemo(
    () => (options.data?.sawingMachines ?? []).map((row) => optionRecord(row.id, row.name)),
    [options.data]
  );
  // Employees receive a processing line's name and a consumable's type and unit, never a rate.
  const optionProcessing = useMemo(
    () =>
      (processingOptions.data?.processingLines ?? []).map((row) => optionRecord(row.id, row.name)),
    [processingOptions.data]
  );
  const optionStock = useMemo(
    () =>
      (processingOptions.data?.consumables ?? []).map((row) => ({
        id: row.id,
        values: { name: row.name, type: row.type, unit: row.unit },
      })),
    [processingOptions.data]
  );
  const optionTransport = useMemo(
    () =>
      (options.data?.transportPairs ?? []).map((pair) => ({
        id: `transport-${pair.carrierId}-${pair.quarryId}`,
        values: { carrierId: pair.carrierId, quarryId: pair.quarryId, rate: "" },
      })),
    [options.data]
  );

  const contractorRecords = useMemo(
    () => (contractors.data ?? []).map(contractorToMasterRecord),
    [contractors.data]
  );

  const data = useMemo(
    () => ({
      ...createEmptyMasterData(),
      carriers: employee ? optionCarriers : carriers.records,
      contractors: contractorRecords,
      customers: customers.records,
      dressing: employee ? optionDressing : dressing.records,
      processing: employee ? optionProcessing : processing.records,
      quarries: employee ? optionQuarries : quarries.records,
      sawing: employee ? optionSawing : sawing.records,
      stock: employee ? optionStock : consumables.records,
      transport: employee ? optionTransport : transportRates.records,
    }),
    [
      carriers.records,
      consumables.records,
      contractorRecords,
      customers.records,
      dressing.records,
      employee,
      optionCarriers,
      optionDressing,
      optionProcessing,
      optionQuarries,
      optionSawing,
      optionStock,
      optionTransport,
      processing.records,
      quarries.records,
      sawing.records,
      transportRates.records,
    ]
  );

  const value = useMemo<MasterDataContextValue>(() => {
    const optionCategory = (target: MasterCategory) =>
      employee &&
      (target === "quarries" ||
        target === "carriers" ||
        target === "transport" ||
        target === "dressing" ||
        target === "sawing");
    // Processing lines and consumables are member-readable through their own options read.
    const processingOptionCategory = (target: MasterCategory) =>
      employee && (target === "processing" || target === "stock");

    const isUsed: MasterDataContextValue["isUsed"] = (target, record) => {
      if (employee) {
        return false;
      }
      return categories[target]?.isUsed(record) ?? false;
    };

    const isLoading: MasterDataContextValue["isLoading"] = (target) => {
      if (optionCategory(target)) {
        return optionsEnabled && options.isPending;
      }
      if (processingOptionCategory(target)) {
        return optionsEnabled && processingOptions.isPending;
      }
      if (!requested[target]) {
        return false;
      }
      if (target === "contractors") {
        return contractors.isPending;
      }
      if (target === "transport") {
        return transportRates.pending || carriers.pending || quarries.pending;
      }
      return categories[target]?.pending ?? false;
    };

    const loadError: MasterDataContextValue["loadError"] = (target) => {
      if (optionCategory(target)) {
        return optionError(options.error);
      }
      if (processingOptionCategory(target)) {
        return optionError(processingOptions.error);
      }
      if (target === "contractors") {
        return optionError(contractors.error);
      }
      if (target === "transport") {
        return transportRates.error ?? carriers.error ?? quarries.error;
      }
      return categories[target]?.error ?? null;
    };

    const retry: MasterDataContextValue["retry"] = (target) => {
      if (optionCategory(target)) {
        options.refetch().catch(() => undefined);
        return;
      }
      if (processingOptionCategory(target)) {
        processingOptions.refetch().catch(() => undefined);
        return;
      }
      if (target === "contractors") {
        contractors.refetch().catch(() => undefined);
        return;
      }
      const source = categories[target];
      if (source) {
        source.refresh().catch(() => undefined);
      }
    };

    return {
      data,
      deleteRecord: (target, record) =>
        employee
          ? Promise.resolve(ADMIN_REQUIRED)
          : (categories[target]?.remove(record) ??
            Promise.resolve("This master category is not connected yet.")),
      isLoading,
      isNumberingLocked: (record) => (employee ? false : quarries.isNumberingLocked(record)),
      isUsed,
      loadError,
      records: EMPTY_RECORDS,
      retry,
      saveRecord: (target, record, options_) =>
        employee
          ? Promise.resolve({ error: ADMIN_REQUIRED })
          : (categories[target]?.save(record, options_.existing, data) ??
            Promise.resolve({ error: "This master category is not connected yet." })),
      usedColours: (record) => (employee ? [] : quarries.usedColours(record)),
    };
  }, [
    carriers.error,
    carriers.pending,
    categories,
    contractors.error,
    contractors.isPending,
    contractors.refetch,
    data,
    employee,
    options.error,
    options.isPending,
    options.refetch,
    optionsEnabled,
    processingOptions.error,
    processingOptions.isPending,
    processingOptions.refetch,
    quarries,
    requested,
    transportRates,
  ]);

  return <MasterDataContext value={value}>{children}</MasterDataContext>;
}

export function useMasterData(): MasterDataContextValue {
  const context = useContext(MasterDataContext);
  if (!context) {
    throw new Error("useMasterData must be used within a master data provider.");
  }
  return context;
}
