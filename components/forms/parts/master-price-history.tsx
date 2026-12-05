"use client";

import { ChevronDownIcon } from "lucide-react";
import { type ReactNode, useCallback, useId, useState } from "react";
import { MasterRateStepChart } from "@/components/forms/parts/master-rate-step-chart";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { MasterRateFlow } from "@/hooks/use-master-rate-flow";
import { cn } from "@/lib/utils";
import type { MasterRatePeriod } from "@/types/master-rate";
import { errorMessage } from "@/utils/error-message";

interface InlineHistoryBodyProps {
  flow: MasterRateFlow;
  onRemove: (period: MasterRatePeriod) => void;
}

/** The section's content: the chart and list, or the load state that stands in for them. */
function HistoryBody({ flow, onRemove }: InlineHistoryBodyProps) {
  const { refetchHistory } = flow;
  const retry = useCallback(() => {
    refetchHistory().catch(() => undefined);
  }, [refetchHistory]);
  if (flow.historyError && flow.periods.length === 0) {
    return (
      <DataAreaError
        message={errorMessage(flow.historyError, "The rates could not be loaded.")}
        onRetry={retry}
        retryLabel="Try again"
      />
    );
  }
  if (flow.historyLoading) {
    return <Skeleton aria-hidden="true" className="h-24 w-full" />;
  }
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
      onRemove={onRemove}
      onShowOlder={flow.loadOlder}
      periods={flow.periods}
      total={flow.total}
    />
  );
}

interface MasterPriceHistoryProps {
  flow: MasterRateFlow;
}

/**
 * "Price history": a section header that discloses the step chart and its list. The panel stays
 * mounted so its height and opacity can move; closed, it is inert and invisible, so it is out of the
 * tab order and the accessibility tree.
 */
export function MasterPriceHistory({ flow }: MasterPriceHistoryProps) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((current) => !current), []);
  const { startRemove } = flow;
  const removePeriod = useCallback(
    (period: MasterRatePeriod) => {
      startRemove(period).catch(() => undefined);
    },
    [startRemove]
  );
  const count = flow.historyLoading ? null : flow.total;
  const body: ReactNode = <HistoryBody flow={flow} onRemove={removePeriod} />;
  return (
    <div className="flex flex-col">
      <h4 className="border-t font-semibold text-sm">
        <button
          aria-controls={panelId}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-3 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={toggle}
          type="button"
        >
          <span>
            Price history
            {count === null ? null : (
              <span className="font-normal text-muted-foreground tabular-nums"> ({count})</span>
            )}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out motion-reduce:transition-none",
              open && "rotate-180"
            )}
          />
        </button>
      </h4>
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity,visibility] ease-out motion-reduce:transition-none",
          open
            ? "grid-rows-[1fr] opacity-100 duration-200"
            : "invisible grid-rows-[0fr] opacity-0 duration-150"
        )}
      >
        <div className="min-h-0 overflow-hidden" id={panelId} inert={!open}>
          <div className="border bg-card p-4">{body}</div>
        </div>
      </div>
    </div>
  );
}
