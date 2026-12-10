"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { TraceNodeSheet } from "@/components/sheets/trace-node-sheet";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import { TraceContent } from "@/components/workspaces/trace/trace-content";
import { TraceHeader, type TraceRefresh } from "@/components/workspaces/trace/trace-header";
import { TraceMetricsStrip } from "@/components/workspaces/trace/trace-metrics-strip";
import { TraceQuarryContent } from "@/components/workspaces/trace/trace-quarry-content";
import { TraceQuarryControls } from "@/components/workspaces/trace/trace-quarry-controls";
import { TraceRecordModeControls } from "@/components/workspaces/trace/trace-record-modes";
import { TRACE_PATH } from "@/constants/erp-navigation";
import { useTraceMemory } from "@/hooks/use-trace-memory";
import {
  isRecordTraceMode,
  isTraceMode,
  recordModeConfig,
  traceModeFromParams,
} from "@/lib/trace/modes";
import {
  DEFAULT_QUARRY_PERIOD,
  hasPartialQuarryRange,
  quarryIdFromParams,
  quarryPeriodFromParams,
  quarryPeriodHref,
} from "@/lib/trace/quarry-period";
import { cn } from "@/lib/utils";
import { useQuarryFlow } from "@/queries/trace/use-quarry-flow";
import { useTrace } from "@/queries/trace/use-trace";
import type { BlockActivityPeriod } from "@/types/production-reports";
import type { TraceNode, TraceQuarryFlow, TraceRecordMode } from "@/types/trace";

/** A quarry id the server does not know reads back with no quarry name, so the scope falls back to all quarries. */
function allQuarriesHref(
  quarryId: string,
  period: BlockActivityPeriod,
  flow: { data: TraceQuarryFlow | undefined; isPlaceholderData: boolean }
): string | null {
  if (quarryId === "" || flow.data === undefined || flow.isPlaceholderData) return null;
  return flow.data.quarry === null ? quarryPeriodHref("", period) : null;
}

/**
 * The address a quarry URL corrects to: a range with only one date falls back to the default
 * period, and a quarry id that is not one reads as all quarries.
 */
function quarryRepairHref(
  search: URLSearchParams,
  period: BlockActivityPeriod,
  quarryId: string,
  flow: { data: TraceQuarryFlow | undefined; isPlaceholderData: boolean }
): string | null {
  if (hasPartialQuarryRange(search)) return quarryPeriodHref(quarryId, DEFAULT_QUARRY_PERIOD);
  if ((search.get("quarry") ?? "").trim() !== quarryId) return quarryPeriodHref(quarryId, period);
  return allQuarriesHref(quarryId, period, flow);
}

interface TraceRestoringProps {
  onRetry: () => void;
  /** A remembered quarry view shows its skeleton; a remembered record view shows nothing until its URL is set. */
  quarry: boolean;
}

function TraceRestoring({ onRetry, quarry }: TraceRestoringProps) {
  return (
    <WorkspaceContent>
      <section className="erp-trace-workspace flex min-w-0 flex-col gap-6">
        {quarry ? (
          <TraceQuarryContent
            error={null}
            flow={undefined}
            isPending
            isPlaceholderData={false}
            onRetry={onRetry}
          />
        ) : null}
      </section>
    </WorkspaceContent>
  );
}

export function TraceWorkspace() {
  const userId = useSessionUserId();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clearStage, hrefFor, restoring, restoringQuarry } = useTraceMemory(
    searchParams.toString()
  );
  const { code, mode } = traceModeFromParams(searchParams);
  const record = isRecordTraceMode(mode);
  const hasCode = record && code !== "" && !restoring;
  const recordKind: TraceRecordMode = isRecordTraceMode(mode) ? mode : "block";
  const quarryId = quarryIdFromParams(searchParams);
  const quarryPeriod = quarryPeriodFromParams(searchParams);
  const trace = useTrace(recordKind, userId, hasCode ? code : undefined);
  const quarryFlow = useQuarryFlow(
    userId,
    { from: quarryPeriod.from, quarry: quarryId || null, to: quarryPeriod.to },
    !(record || restoring)
  );
  const { data, error, isPending, isPlaceholderData, refetch } = trace;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quarryChoice, setQuarryChoice] = useState<{ id: string; label: string } | null>(null);
  const quarryName =
    quarryChoice?.id === quarryId ? quarryChoice.label : (quarryFlow.data?.quarry ?? null);
  const recordHref = record ? recordModeConfig(mode).href : null;

  const selectMode = useCallback(
    (values: string[]) => {
      const [next] = values;
      if (!(next && isTraceMode(next))) return;
      setSelectedId(null);
      router.replace(hrefFor(next), { scroll: false });
    },
    [hrefFor, router]
  );
  // A picked record is a choice the user made, so it is a history entry.
  const pickCode = useCallback(
    (next: string) => {
      setSelectedId(null);
      router.push(recordHref?.(next) ?? TRACE_PATH, { scroll: false });
    },
    [recordHref, router]
  );
  const clearCode = useCallback(() => {
    setSelectedId(null);
    router.replace(recordHref?.("") ?? TRACE_PATH, { scroll: false });
  }, [recordHref, router]);
  const selectNode = useCallback((node: TraceNode) => setSelectedId(node.id), []);
  const clearStageRecord = useCallback(() => {
    const target = clearStage();
    setSelectedId(null);
    router.replace(target, { scroll: false });
  }, [clearStage, router]);
  const closeSheet = useCallback((open: boolean) => {
    if (!open) setSelectedId(null);
  }, []);
  const refetchTrace = useCallback(() => {
    refetch().catch(() => undefined);
  }, [refetch]);
  const updateQuarry = useCallback(
    (nextQuarry: string, nextPeriod: BlockActivityPeriod) => {
      router.replace(quarryPeriodHref(nextQuarry, nextPeriod), { scroll: false });
    },
    [router]
  );
  const selectQuarry = useCallback(
    (nextQuarry: string, label: string) => {
      setQuarryChoice({ id: nextQuarry, label });
      updateQuarry(nextQuarry, quarryPeriod.period);
    },
    [quarryPeriod.period, updateQuarry]
  );
  const selectPeriod = useCallback(
    (period: BlockActivityPeriod) => updateQuarry(quarryId, period),
    [quarryId, updateQuarry]
  );
  const refetchQuarry = useCallback(() => {
    quarryFlow.refetch().catch(() => undefined);
  }, [quarryFlow.refetch]);

  const repairHref = record
    ? null
    : quarryRepairHref(searchParams, quarryPeriod.period, quarryId, quarryFlow);

  useEffect(() => {
    if (repairHref !== null) router.replace(repairHref, { scroll: false });
  }, [repairHref, router]);

  const refresh: TraceRefresh = record
    ? {
        disabled: !hasCode,
        label: "trace",
        onRefresh: refetchTrace,
        pending: trace.isFetching,
      }
    : {
        disabled: false,
        label: "quarry flow",
        onRefresh: refetchQuarry,
        pending: quarryFlow.isFetching,
      };

  if (restoring) {
    return <TraceRestoring onRetry={refetchQuarry} quarry={restoringQuarry} />;
  }

  const selectedNode = hasCode
    ? (data?.nodes.find((node) => node.id === selectedId) ?? null)
    : null;

  return (
    <>
      <WorkspaceContent fixedTable={record}>
        <section
          className={cn(
            "erp-trace-workspace flex min-w-0 flex-col gap-6",
            record && "erp-trace-workspace-record min-h-0 flex-1"
          )}
        >
          <TraceHeader mode={mode} onModeChange={selectMode} refresh={refresh}>
            {record ? (
              <TraceRecordModeControls
                code={code}
                hasCode={hasCode}
                mode={mode}
                onChange={pickCode}
                onClear={clearCode}
                onClearStage={clearStageRecord}
                userId={userId}
              />
            ) : (
              <TraceQuarryControls
                onPeriodChange={selectPeriod}
                onQuarryChange={selectQuarry}
                period={quarryPeriod.period}
                quarryId={quarryId}
                quarryName={quarryName}
              />
            )}
          </TraceHeader>
          {record ? (
            <TraceMetricsStrip
              data={data}
              hasCode={hasCode}
              isPending={isPending}
              isPlaceholderData={isPlaceholderData}
              mode={mode}
            />
          ) : null}
          {record ? (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <div className="min-h-0 flex-1 border bg-card">
                <TraceContent
                  data={data}
                  error={error}
                  hasCode={hasCode}
                  isPending={isPending}
                  isPlaceholderData={isPlaceholderData}
                  mode={mode}
                  onRetry={refetchTrace}
                  onSelectNode={selectNode}
                  selectedId={selectedId}
                />
              </div>
            </div>
          ) : (
            <TraceQuarryContent
              error={quarryFlow.error}
              flow={quarryFlow.data}
              isPending={quarryFlow.isPending}
              isPlaceholderData={quarryFlow.isPlaceholderData}
              onRetry={refetchQuarry}
            />
          )}
        </section>
      </WorkspaceContent>
      <TraceNodeSheet
        focusId={data?.focus ?? null}
        node={record ? selectedNode : null}
        onOpenChange={closeSheet}
        open={record && selectedNode !== null}
      />
    </>
  );
}
