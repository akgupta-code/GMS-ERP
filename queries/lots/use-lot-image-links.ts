import { useQuery } from "@tanstack/react-query";
import { LOT_IMAGE_LINKS_STALE_MS } from "@/constants/lot-images";
import { fetchLotImageLinks } from "@/fetchers/lots";
import { lotsKeys } from "@/queries/lots/keys";

/** Signed links for a draft's stored images; a resumed draft reads them when it opens. */
export function useLotImageLinks(userId: string, storagePaths: readonly string[]) {
  return useQuery({
    enabled: storagePaths.length > 0,
    queryFn: ({ signal }) => fetchLotImageLinks(userId, storagePaths, signal),
    queryKey: lotsKeys.imageLinks(userId, storagePaths),
    staleTime: LOT_IMAGE_LINKS_STALE_MS,
  });
}
