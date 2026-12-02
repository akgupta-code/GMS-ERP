import { useQuery } from "@tanstack/react-query";
import { fetchLotImages } from "@/fetchers/lots";
import { lotsKeys } from "@/queries/lots/keys";

const LOT_IMAGES_STALE_MS = 30 * 60 * 1000;

/** One lot's images, read only where that lot's details are shown. Signed URLs live an hour. */
export function useLotImages(userId: string, lotCode: string, enabled = true) {
  return useQuery({
    enabled: enabled && lotCode.length > 0,
    queryFn: ({ signal }) => fetchLotImages(userId, lotCode, signal),
    queryKey: lotsKeys.lotImages(userId, lotCode),
    staleTime: LOT_IMAGES_STALE_MS,
  });
}
