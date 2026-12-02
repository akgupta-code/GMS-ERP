import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchTrace } from "@/fetchers/trace";
import { traceKeys } from "@/queries/trace/keys";
import type { TraceRecordMode } from "@/types/trace";

/** One record's trace graph; idle until a record is chosen, and the last graph stays while the next loads. */
export function useTrace(kind: TraceRecordMode, userId: string, code: string | undefined) {
  const active = code !== undefined;
  return useQuery({
    enabled: active,
    placeholderData: active ? keepPreviousData : undefined,
    queryFn: ({ signal }) => fetchTrace(kind, userId, code ?? "", signal),
    queryKey: traceKeys.record(userId, kind, code ?? ""),
    staleTime: 30_000,
  });
}
