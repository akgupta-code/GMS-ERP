"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchDressingCandidateDetail } from "@/fetchers/dressing";
import { dressingKeys } from "@/queries/dressing/keys";

/**
 * One picked source's own rows, read when the picker shows it. A recovered draft may name a source
 * the form does not carry, so the same read resolves its dimensions and piece numbering.
 */
export function useDressingCandidateDetail(userId: string, code: string | null) {
  return useQuery({
    enabled: code !== null,
    queryFn: ({ signal }) => fetchDressingCandidateDetail(userId, code ?? "", signal),
    queryKey: dressingKeys.candidateDetail(userId, code ?? ""),
  });
}
