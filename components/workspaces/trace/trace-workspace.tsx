"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { TraceNodeSheet } from "@/components/sheets/trace-node-sheet";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import { TraceContent } from "@/components/workspaces/trace/trace-content";
import { TraceHeader } from "@/components/workspaces/trace/trace-header";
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
import { quarryPeriodFromParams, quarryPeriodHref } from "@/lib/trace/quarry-period";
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

export function TraceWorkspace() {
  const userId = useSessionUserId();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clearStage, hrefFor, restoring, stageReturnMode } = useTraceMemory(
    searchParams.toString()
  );
  const { code, mode } = traceModeFromParams(searchParams);
  const record = isRecordTraceMode(mode);
  const hasCode = record && code !== "" && !restoring;
  const recordKind: TraceRecordMode = isRecordTraceMode(mode) ? mode : "block";
  const quarryId = searchParams.get("quarry")?.trim() ?? "";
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
  const selectCode = useCallback(
    (next: string) => {
      setSelectedId(null);
      router.replace(recordHref?.(next) ?? TRACE_PATH, { scroll: false });
    },
    [recordHref, router]
  );
  const selectNode = useCallback((node: TraceNode) => setSelectedId(node.id), []);
  const clearCode = useCallback(() => {
    selectCode("");
  }, [selectCode]);
  const clearStageRecord = useCallback(() => {
    const target = hrefFor(stageReturnMode);
    clearStage();
    setSelectedId(null);
    router.replace(target, { scroll: false });
  }, [clearStage, hrefFor, router, stageReturnMode]);
  const closeSheet = useCallback((open: boolean) => {
    if (!open) setSelectedId(null);
  }, []);
  const retry = useCallback(async () => {
    await refetch();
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
  const retryQuarry = useCallback(async () => {
    await quarryFlow.refetch();
  }, [quarryFlow.refetch]);

  const allQuarriesTarget = allQuarriesHref(quarryId, quarryPeriod.period, quarryFlow);

  useEffect(() => {
    if (allQuarriesTarget !== null) router.replace(allQuarriesTarget, { scroll: false });
  }, [allQuarriesTarget, router]);

  if (restoring) {
    return (
      <WorkspaceContent>
        <section className="erp-trace-workspace flex min-w-0 flex-col gap-6">
          <TraceQuarryContent
            error={null}
            flow={undefined}
            isPending
            isPlaceholderData={false}
            onRetry={retryQuarry}
          />
        </section>
      </WorkspaceContent>
    );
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
          <TraceHeader mode={mode} onModeChange={selectMode}>
            {record ? (
              <TraceRecordModeControls
                code={code}
                hasCode={hasCode}
                mode={mode}
                onChange={selectCode}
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
                  onRetry={retry}
                  onSelectNode={selectNode}
                />
              </div>
            </div>
          ) : (
            <TraceQuarryContent
              error={quarryFlow.error}
              flow={quarryFlow.data}
              isPending={quarryFlow.isPending}
              isPlaceholderData={quarryFlow.isPlaceholderData}
              onRetry={retryQuarry}
            />
          )}
        </section>
      </WorkspaceContent>
      <TraceNodeSheet
        edges={data?.edges ?? []}
        focusId={data?.focus ?? null}
        node={record ? selectedNode : null}
        onOpenChange={closeSheet}
        open={record && selectedNode !== null}
      />
    </>
  );
}
