"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchSawingPieceSource } from "@/fetchers/sawing";
import { sawingKeys } from "@/queries/sawing/keys";

/**
 * One picked piece's own rows, read when the picker shows it. A recovered draft may name a piece
 * the form does not carry, so the same read resolves its dimensions and figures.
 */
export function useSawingPieceSource(userId: string, code: string | null) {
  return useQuery({
    enabled: code !== null,
    queryFn: ({ signal }) => fetchSawingPieceSource(userId, code ?? "", signal),
    queryKey: sawingKeys.source(userId, code ?? ""),
  });
}
