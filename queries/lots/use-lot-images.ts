import { useQuery } from "@tanstack/react-query";
import { fetchLotImages } from "@/fetchers/lots";
import { lotsKeys } from "@/queries/lots/keys";

/** Image bodies are requested only where the gallery renders, never by the list route. */
export function useLotImages(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchLotImages(userId),
    queryKey: lotsKeys.images(userId),
  });
}
