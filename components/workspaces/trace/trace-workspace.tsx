"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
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
import {
  isRecordTraceMode,
  isTraceMode,
  recordModeConfig,
  TRACE_MODES,
  traceModeFromParams,
} from "@/lib/trace/modes";
import { quarryPeriodFromParams, quarryPeriodRange } from "@/lib/trace/quarry-period";
import { cn } from "@/lib/utils";
import { useQuarryFlow } from "@/queries/trace/use-quarry-flow";
import { useTrace } from "@/queries/trace/use-trace";
import type { BlockActivityPeriod } from "@/types/production-reports";
import type { TraceNode } from "@/types/trace";

export function TraceWorkspace() {
  const userId = useSessionUserId();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { code, mode } = traceModeFromParams(searchParams);
  const record = isRecordTraceMode(mode);
  const hasCode = record && code !== "";
  const recordMode = mode === "lot" ? "lot" : "block";
  const quarryId = searchParams.get("quarry")?.trim() ?? "";
  const quarryPeriod = quarryPeriodFromParams(searchParams);
  const trace = useTrace(recordMode, userId, hasCode ? code : undefined);
  const quarryFlow = useQuarryFlow(
    userId,
    { from: quarryPeriod.from, quarry: quarryId || null, to: quarryPeriod.to },
    !record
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
      router.replace(TRACE_MODES[next].emptyHref, { scroll: false });
    },
    [router]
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
  const closeSheet = useCallback((open: boolean) => {
    if (!open) setSelectedId(null);
  }, []);
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const updateQuarry = useCallback(
    (nextQuarry: string, nextPeriod: BlockActivityPeriod) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("mode", "quarry");
      if (nextQuarry) params.set("quarry", nextQuarry);
      else params.delete("quarry");
      params.set("period", nextPeriod.preset);
      const range = quarryPeriodRange(nextPeriod);
      if (range) {
        params.set("from", range.from);
        params.set("to", range.to);
      } else {
        params.delete("from");
        params.delete("to");
      }
      router.replace(`${TRACE_PATH}?${params}`, { scroll: false });
    },
    [router, searchParams]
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
        node={record ? selectedNode : null}
        onOpenChange={closeSheet}
        open={record && selectedNode !== null}
        rootId={record ? (data?.root.id ?? null) : null}
      />
    </>
  );
}
