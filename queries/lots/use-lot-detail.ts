import { useQuery } from "@tanstack/react-query";
import { fetchLotDetail } from "@/fetchers/lot-detail";
import { lotsKeys } from "@/queries/lots/keys";

/** The lot details sheet's figures for one `LOT-n` code; idle when no code is known. */
export function useLotDetail(userId: string, lotCode: string | undefined) {
  return useQuery({
    enabled: lotCode !== undefined,
    queryFn: ({ signal }) => fetchLotDetail(userId, lotCode ?? "", signal),
    queryKey: lotsKeys.detail(userId, lotCode ?? ""),
  });
}
