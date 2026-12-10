"use client";

import { WorkflowIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { DataAreaError } from "@/components/shared/data-area-error";
import { TraceCanvasSkeleton } from "@/components/trace/trace-canvas-skeleton";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api-utils";
import { recordModeConfig } from "@/lib/trace/modes";
import { cn } from "@/lib/utils";
import type { TraceGraph, TraceNode, TraceRecordMode } from "@/types/trace";
import { errorMessage } from "@/utils/error-message";

const TraceCanvas = dynamic(() => import("@/components/trace/trace-canvas"), {
  loading: () => <TraceCanvasSkeleton />,
  ssr: false,
});

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.code === "NOT_FOUND";
}

interface TraceContentProps {
  data: TraceGraph | undefined;
  error: unknown;
  hasCode: boolean;
  isPending: boolean;
  isPlaceholderData: boolean;
  mode: TraceRecordMode;
  onRetry: () => void;
  onSelectNode: (node: TraceNode) => void;
  selectedId: string | null;
}

export function TraceContent({
  data,
  error,
  hasCode,
  isPending,
  isPlaceholderData,
  mode,
  onRetry,
  onSelectNode,
  selectedId,
}: TraceContentProps) {
  const config = recordModeConfig(mode);
  if (!hasCode) {
    return (
      <Empty className="h-full border-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <WorkflowIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{config.empty}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }
  if (isNotFound(error)) {
    return (
      <Empty className="h-full border-0">
        <EmptyHeader>
          <EmptyTitle>{config.notFound}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }
  if (error) {
    return (
      <DataAreaError
        className="m-4"
        message={errorMessage(error, config.error)}
        onRetry={onRetry}
      />
    );
  }
  if (isPending) {
    return <TraceCanvasSkeleton />;
  }
  if (data) {
    return (
      <div className="relative h-full">
        <div
          aria-busy={isPlaceholderData}
          className={cn("h-full", isPlaceholderData && "pointer-events-none opacity-60")}
        >
          <TraceCanvas graph={data} onSelectNode={onSelectNode} selectedId={selectedId} />
        </div>
        {isPlaceholderData ? (
          <div className="absolute top-3 right-3 z-10">
            <Spinner aria-label="Loading trace" className="text-muted-foreground" />
          </div>
        ) : null}
      </div>
    );
  }
  return null;
}
