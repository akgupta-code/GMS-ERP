import { useQuery } from "@tanstack/react-query";
import { fetchSaleDetail } from "@/fetchers/sale-detail";
import { salesKeys } from "@/queries/sales/keys";

/** One sale's details sheet, read when the sheet opens. */
export function useSaleDetail(userId: string, saleCode: string | undefined) {
  return useQuery({
    enabled: saleCode !== undefined,
    queryFn: ({ signal }) => fetchSaleDetail(userId, saleCode ?? "", signal),
    queryKey: salesKeys.detail(userId, saleCode ?? ""),
  });
}
