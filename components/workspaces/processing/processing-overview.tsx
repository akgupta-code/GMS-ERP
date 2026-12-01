"use client";

import { format } from "date-fns";
import { useCallback } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PROCESSING_STAGES, type ProcessingStage } from "@/constants/consumables";
import { PROCESSING_STAGE_LABELS } from "@/constants/production-reports";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { useSessionState } from "@/hooks/use-session-state";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal } from "@/lib/factory/factory-operations";
import { processingRecentRangeSchema } from "@/lib/validations/session-state";
import { useProcessingOverview } from "@/queries/processing-overview/use-processing-overview";
import type {
  ProcessingOverviewBlock,
  ProcessingOverviewPendingBlock,
  ProcessingOverviewStage,
} from "@/types/processing-overview";
import { errorMessage } from "@/utils/error-message";
import { pluralize } from "@/utils/pluralize";
import { isTableLoading } from "@/utils/record-table";

interface ProcessingOverviewProps {
  canCreate: boolean;
  /** True while the records behind the stage lists are still loading. */
  loading?: boolean;
  /** A waiting block was picked: it starts its stage with the slabs the read returned. */
  onStart: (block: ProcessingOverviewPendingBlock, stage: ProcessingStage) => void;
}

interface StageListProps {
  loading: boolean;
  stage: ProcessingStage;
}

const SKELETON_ROWS = [0, 1] as const;

const EMPTY_STAGES: ProcessingOverviewStage[] = PROCESSING_STAGES.map((stage) => ({
  pending: [],
  recent: [],
  stage,
}));

/** Value-only placeholder for a stage card's list: the card and its heading stay. */
function StageSkeleton() {
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      {SKELETON_ROWS.map((row) => (
        <Skeleton aria-hidden="true" className="h-4 w-2/3" key={row} />
      ))}
    </div>
  );
}

function RecentStageList({
  loading,
  recent,
}: StageListProps & { recent: ProcessingOverviewBlock[] }) {
  if (loading) return <StageSkeleton />;
  if (recent.length === 0) {
    return <p className="px-4 py-5 text-muted-foreground text-sm">No logs</p>;
  }
  return (
    <ul className="divide-y px-4">
      {recent.map((block) => (
        <li className="py-3" key={block.blockCode}>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="font-semibold">{formatFactoryCode(block.blockCode)}</span>
            <span className="text-right text-sm tabular-nums">
              {pluralize(block.slabCount, "slab")} · {decimal(Number(block.area))} sq. ft.
            </span>
          </div>
          {block.consumables.length > 0 && (
            <p className="wrap-break-word mt-2 text-muted-foreground text-xs">
              <span className="font-medium text-foreground">Consumable:</span>{" "}
              {block.consumables.join(", ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

interface PendingBlockButtonProps {
  block: ProcessingOverviewPendingBlock;
  canCreate: boolean;
  onStart: (block: ProcessingOverviewPendingBlock, stage: ProcessingStage) => void;
  stage: ProcessingStage;
}

function PendingBlockButton({ block, canCreate, onStart, stage }: PendingBlockButtonProps) {
  const start = useCallback(() => onStart(block, stage), [block, onStart, stage]);
  return (
    <Button
      aria-label={`Log ${stage.toLowerCase()} for ${formatFactoryCode(block.blockCode)} · ${pluralize(block.slabCount, "slab")}`}
      className="h-auto w-full justify-between gap-3 whitespace-normal rounded-none px-4 py-3"
      data-block={block.blockCode}
      data-stage={stage}
      disabled={!canCreate}
      onClick={start}
      variant="ghost"
    >
      <span className="min-w-0 text-left">
        <span className="wrap-break-word block font-semibold">
          {formatFactoryCode(block.blockCode)}
        </span>
      </span>
      <span className="w-32 shrink-0 text-right text-sm tabular-nums">
        {pluralize(block.slabCount, "slab")}
        <br />
        {decimal(Number(block.area))} sq. ft.
      </span>
    </Button>
  );
}

interface PendingStageListProps extends StageListProps {
  canCreate: boolean;
  onStart: (block: ProcessingOverviewPendingBlock, stage: ProcessingStage) => void;
  pending: ProcessingOverviewPendingBlock[];
}

function PendingStageList({ canCreate, loading, onStart, pending, stage }: PendingStageListProps) {
  if (loading) return <StageSkeleton />;
  return (
    <>
      <ul className="divide-y">
        {pending.map((block) => (
          <li key={block.blockCode}>
            <PendingBlockButton
              block={block}
              canCreate={canCreate}
              onStart={onStart}
              stage={stage}
            />
          </li>
        ))}
      </ul>
      {pending.length === 0 && (
        <p className="px-4 py-5 text-muted-foreground text-sm">Nothing waiting</p>
      )}
    </>
  );
}

export function ProcessingOverview({
  canCreate,
  loading = false,
  onStart,
}: ProcessingOverviewProps) {
  const userId = useSessionUserId();
  const [recentRange, setRecentRange, recentReady] = useSessionState(
    SESSION_STATE_KEYS.processingRecentRange,
    processingRecentRangeSchema,
    "latest"
  );
  const today = format(new Date(), "yyyy-MM-dd");
  const overview = useProcessingOverview(
    userId,
    recentRange,
    recentRange === "today" ? today : null,
    recentReady
  );
  const { refetch } = overview;
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const isPending = loading || !recentReady || isTableLoading(overview);
  const stages = overview.data?.stages ?? EMPTY_STAGES;
  const showRecent = useCallback(() => setRecentRange("latest"), [setRecentRange]);
  const showToday = useCallback(() => setRecentRange("today"), [setRecentRange]);
  if (overview.error) {
    return (
      <DataAreaError
        message={errorMessage(overview.error, "The processing overview could not be loaded.")}
        onRetry={retry}
      />
    );
  }
  return (
    <div className="flex flex-col gap-7">
      <section aria-label="Recent processing" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading font-semibold text-lg">Recent processing</h2>
          {recentReady ? (
            <fieldset aria-label="Processing period" className="flex w-fit gap-0.5 bg-muted p-0.5">
              <legend className="sr-only">Processing period</legend>
              <Button
                aria-pressed={recentRange === "latest"}
                onClick={showRecent}
                size="sm"
                type="button"
                variant={recentRange === "latest" ? "outline" : "ghost"}
              >
                Latest 3 blocks
              </Button>
              <Button
                aria-pressed={recentRange === "today"}
                onClick={showToday}
                size="sm"
                type="button"
                variant={recentRange === "today" ? "outline" : "ghost"}
              >
                Today
              </Button>
            </fieldset>
          ) : (
            <Skeleton aria-hidden="true" className="h-8 w-56" />
          )}
        </div>
        <div className="grid gap-4 xl:grid-cols-3">
          {stages.map(({ recent, stage }) => (
            <section
              aria-label={PROCESSING_STAGE_LABELS[stage].recent}
              className="min-w-0 border bg-card"
              key={stage}
            >
              <h3 className="border-b bg-muted/40 px-4 py-3 font-semibold text-sm">
                {PROCESSING_STAGE_LABELS[stage].recent}
              </h3>
              <RecentStageList loading={isPending} recent={recent} stage={stage} />
            </section>
          ))}
        </div>
      </section>
      <section aria-label="Pending processing" className="flex flex-col gap-4">
        <h2 className="font-heading font-semibold text-lg">Ready for processing</h2>
        <div className="grid gap-4 xl:grid-cols-3">
          {stages.map(({ pending: waiting, stage }) => (
            <section
              aria-label={PROCESSING_STAGE_LABELS[stage].pending}
              className="min-w-0 border bg-card"
              key={stage}
            >
              <div className="border-b bg-muted/40 px-4 py-3">
                <h3 className="font-semibold text-sm">{PROCESSING_STAGE_LABELS[stage].pending}</h3>
              </div>
              <PendingStageList
                canCreate={canCreate}
                loading={isPending}
                onStart={onStart}
                pending={waiting}
                stage={stage}
              />
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
