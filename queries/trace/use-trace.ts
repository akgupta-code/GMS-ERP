import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchTrace } from "@/fetchers/trace";
import { traceKeys } from "@/queries/trace/keys";
import type { TraceRecordMode } from "@/types/trace";

/** One trace graph; idle until a record is chosen, and the last graph stays while the next loads. */
export function useTrace(mode: TraceRecordMode, userId: string, code: string | undefined) {
  const active = code !== undefined;
  return useQuery({
    enabled: active,
    placeholderData: active ? keepPreviousData : undefined,
    queryFn: ({ signal }) => fetchTrace(mode, userId, code ?? "", signal),
    queryKey:
      mode === "block" ? traceKeys.block(userId, code ?? "") : traceKeys.lot(userId, code ?? ""),
    staleTime: 30_000,
  });
}
