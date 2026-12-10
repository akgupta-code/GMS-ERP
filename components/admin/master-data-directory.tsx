"use client";

import {
  FactoryIcon,
  HammerIcon,
  HardHatIcon,
  type LucideIcon,
  MountainIcon,
  PackageIcon,
  PlusIcon,
  RouteIcon,
  ScissorsIcon,
  TruckIcon,
  UsersIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { LoadingAction } from "@/components/shared/loading-action";
import { MetricValueSkeleton } from "@/components/shared/metric-value-skeleton";
import { MasterRecordSheet } from "@/components/sheets/master-record-sheet";
import { PowerCostUpdateSheet } from "@/components/sheets/power-cost-update-sheet";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import { MASTERS_BASE_PATH } from "@/constants/erp-navigation";
import { type MasterCategory, masterCategories, masterConfig } from "@/lib/masters/master-data";
import { useMasterCounts } from "@/queries/master-counts/use-master-counts";
import { errorMessage } from "@/utils/error-message";

const categoryIcons: Record<MasterCategory, LucideIcon> = {
  carriers: TruckIcon,
  contractors: HardHatIcon,
  customers: UsersIcon,
  dressing: HammerIcon,
  power: ZapIcon,
  processing: FactoryIcon,
  quarries: MountainIcon,
  sawing: ScissorsIcon,
  stock: PackageIcon,
  transport: RouteIcon,
};

function MasterCategoryCard({
  category,
  count,
  loadError,
  loading,
  masterBasePath,
  onAdd,
  onRetry,
}: {
  category: MasterCategory;
  count: number;
  loadError: string | null;
  loading: boolean;
  masterBasePath: string;
  onAdd: (category: MasterCategory) => void;
  onRetry: (category: MasterCategory) => void;
}) {
  const config = masterConfig[category];
  const Icon = categoryIcons[category];
  const addRecord = useCallback(() => onAdd(category), [category, onAdd]);
  const retry = useCallback(() => onRetry(category), [category, onRetry]);
  return (
    <div className="relative flex h-full w-full min-w-0 flex-col gap-3 border bg-card p-4 transition-colors hover:bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))]">
      <Link
        className="flex min-w-0 flex-1 flex-col gap-3 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring focus-visible:after:outline-offset-2"
        href={`${masterBasePath}/${category}`}
      >
        <div className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate font-heading font-semibold text-sm">{config.label}</span>
          </span>
          {!config.singleton && loading ? (
            <MetricValueSkeleton className="mt-0 h-5 w-8 shrink-0" />
          ) : null}
          {config.singleton || loading || loadError ? null : (
            <Badge className="shrink-0 font-mono tabular-nums" variant="secondary">
              {count}
            </Badge>
          )}
        </div>
      </Link>
      {loadError ? (
        <div className="relative">
          <DataAreaError
            className="border-0 p-0"
            message={loadError}
            onRetry={retry}
            retryLabel="Try again"
          />
        </div>
      ) : null}
      <LoadingAction
        aria-label={`Add ${config.singular}`}
        className="relative self-end"
        disabled={Boolean(loadError)}
        loading={loading}
        onClick={addRecord}
        size="sm"
        type="button"
        variant="outline"
      >
        <PlusIcon data-icon="inline-start" />
        Add
      </LoadingAction>
    </div>
  );
}

export function MasterDataDirectory({
  masterBasePath = MASTERS_BASE_PATH,
}: {
  /** The master directory route; the category cards link beneath it. */
  masterBasePath?: string;
}) {
  const userId = useSessionUserId();
  const counts = useMasterCounts(userId);
  const countByCategory = useMemo(
    () => new Map((counts.data ?? []).map((row) => [row.category, row.count])),
    [counts.data]
  );
  const loadError =
    counts.error === null ? null : errorMessage(counts.error, "Master counts could not be loaded.");
  const loading = counts.isPending;
  const [categoryToAdd, setCategoryToAdd] = useState<MasterCategory | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [powerOpen, setPowerOpen] = useState(false);
  const addRecord = useCallback((category: MasterCategory) => {
    // Power is one factory-wide master, so its card opens the rate sheet from today instead of a
    // master record form that has no row to create.
    if (masterConfig[category].singleton) {
      setPowerOpen(true);
      return;
    }
    setCategoryToAdd(category);
    setEditorOpen(true);
  }, []);
  const retryCounts = useCallback(() => {
    counts.refetch().catch(() => undefined);
  }, [counts.refetch]);
  const retryCategory = useCallback(
    (_category: MasterCategory) => {
      retryCounts();
    },
    [retryCounts]
  );
  const save = useCallback(() => {
    if (!categoryToAdd) {
      return;
    }
    toast.add({ title: `${masterConfig[categoryToAdd].label} updated`, type: "success" });
    setEditorOpen(false);
  }, [categoryToAdd]);
  const closePower = useCallback(() => setPowerOpen(false), []);
  const savePower = useCallback(() => {
    toast.add({ title: "Power cost updated", type: "success" });
    setPowerOpen(false);
  }, []);
  return (
    <div className="min-h-0 flex-1">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {masterCategories.map((category) => (
          <li className="flex min-w-0" key={category}>
            <MasterCategoryCard
              category={category}
              count={countByCategory.get(category) ?? 0}
              loadError={loadError}
              loading={loading}
              masterBasePath={masterBasePath}
              onAdd={addRecord}
              onRetry={retryCategory}
            />
          </li>
        ))}
      </ul>
      {categoryToAdd ? (
        <MasterRecordSheet
          category={categoryToAdd}
          onOpenChange={setEditorOpen}
          onSave={save}
          open={editorOpen}
        />
      ) : null}
      <PowerCostUpdateSheet onClose={closePower} onSaved={savePower} open={powerOpen} />
    </div>
  );
}
