"use client";

import { type ReactNode, useCallback, useState } from "react";
import type { PowerCostSeed } from "@/components/forms/master/power-cost-form";
import { MasterRateStepChart } from "@/components/forms/parts/master-rate-step-chart";
import { DataAreaError } from "@/components/shared/data-area-error";
import { LoadingAction } from "@/components/shared/loading-action";
import { PowerCostSheet } from "@/components/sheets/power-cost-sheet";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { usePowerCostFlow } from "@/hooks/use-power-cost-flow";
import { formatMasterRateAmount } from "@/lib/masters/master-data";
import { isFirstRateDate } from "@/lib/masters/master-rates";
import type { MasterRatePeriod } from "@/types/master-rate";
import { errorMessage } from "@/utils/error-message";
import { formatDisplayDate } from "@/utils/format-date";
import { formatDecimal } from "@/utils/format-decimal";

interface PeriodFactProps {
  label: string;
  value: string;
}

function PeriodFact({ label, value }: PeriodFactProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="wrap-anywhere text-sm tabular-nums">{value}</dd>
    </div>
  );
}

/** The rate in force today: the derived ₹ per sq. ft., then the inputs and the period's start. */
function PowerCostSummary({ period }: { period: MasterRatePeriod }) {
  return (
    <section aria-label="Power cost in force" className="border bg-card p-5">
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-xs">Cost / sq. ft. (₹)</p>
        <p className="font-heading font-semibold text-3xl tabular-nums">
          {formatMasterRateAmount(period.rate)}
        </p>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-4">
        <PeriodFact
          label="Monthly fixed amount (₹)"
          value={formatMasterRateAmount(period.fixedAmount ?? "")}
        />
        <PeriodFact
          label="Production estimate (sq. ft. / month)"
          value={
            period.productionEstimate === null
              ? "—"
              : formatDecimal(Number(period.productionEstimate))
          }
        />
        <PeriodFact
          label="Variable cost / sq. ft. (₹)"
          value={formatMasterRateAmount(period.variableRate ?? "")}
        />
        <PeriodFact
          label="Effective from"
          value={
            isFirstRateDate(period.effectiveOn)
              ? "The start"
              : formatDisplayDate(period.effectiveOn)
          }
        />
      </dl>
    </section>
  );
}

interface PowerHistoryProps {
  flow: ReturnType<typeof usePowerCostFlow>;
  onEdit: (period: MasterRatePeriod) => void;
  onRemove: (period: MasterRatePeriod) => void;
}

/** The dated rows: the step chart and its list, or the empty state when none is recorded. */
function PowerHistory({ flow, onEdit, onRemove }: PowerHistoryProps) {
  if (flow.periods.length === 0) {
    return (
      <Empty className="border bg-card">
        <EmptyHeader>
          <EmptyTitle>No rates recorded</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <MasterRateStepChart
      hasOlder={flow.hasOlder}
      loadingOlder={flow.loadingOlder}
      onEdit={onEdit}
      onRemove={onRemove}
      onShowOlder={flow.loadOlder}
      periods={flow.periods}
      total={flow.total}
    />
  );
}

/**
 * The power cost master: one factory-wide rate with no master row to list. The screen shows the rate
 * in force and its dated history; the editor lives in a sheet opened from the heading or a row.
 */
export function PowerCostCategoryView() {
  const flow = usePowerCostFlow();
  const { backToView, startRemove } = flow;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [seed, setSeed] = useState<PowerCostSeed | null>(null);

  const open = useCallback(
    (next: PowerCostSeed) => {
      backToView();
      setSeed(next);
      setSheetOpen(true);
    },
    [backToView]
  );
  const openAdd = useCallback(() => open({ mode: "add" }), [open]);
  const openEdit = useCallback(
    (period: MasterRatePeriod) => open({ mode: "edit", period }),
    [open]
  );
  const openRemove = useCallback(
    (period: MasterRatePeriod) => {
      backToView();
      startRemove(period).catch(() => undefined);
      setSeed({ mode: "remove", period });
      setSheetOpen(true);
    },
    [backToView, startRemove]
  );
  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    backToView();
  }, [backToView]);
  const retry = useCallback(() => {
    flow.refetchHistory().catch(() => undefined);
  }, [flow]);

  const loadError =
    flow.historyError && flow.periods.length === 0
      ? errorMessage(flow.historyError, "The rates could not be loaded.")
      : null;

  let content: ReactNode;
  if (loadError) {
    content = <DataAreaError message={loadError} onRetry={retry} retryLabel="Try again" />;
  } else if (flow.historyLoading) {
    content = <Skeleton aria-hidden="true" className="h-40 w-full" />;
  } else {
    content = (
      <>
        {flow.current === null ? null : <PowerCostSummary period={flow.current} />}
        <div className="border bg-card p-5">
          <PowerHistory flow={flow} onEdit={openEdit} onRemove={openRemove} />
        </div>
      </>
    );
  }

  return (
    <section
      aria-label="Power cost master data"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <div className="erp-records-heading flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="sr-only flex flex-col gap-2 md:not-sr-only">
          <h1 className="font-heading font-semibold text-3xl tracking-tight">Power cost</h1>
        </div>
        <LoadingAction
          className="erp-new-record-action"
          disabled={loadError !== null || flow.current === null}
          loading={flow.historyLoading}
          onClick={openAdd}
        >
          Update power cost
        </LoadingAction>
      </div>
      <div className="flex min-h-0 min-w-0 flex-col gap-5 md:flex-1">
        {content}
        <PowerCostSheet flow={flow} onClose={closeSheet} open={sheetOpen} seed={seed} />
      </div>
    </section>
  );
}
