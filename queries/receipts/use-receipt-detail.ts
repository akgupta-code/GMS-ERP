import { useQuery } from "@tanstack/react-query";
import { fetchReceiptDetail } from "@/fetchers/receipts";
import { receiptKeys } from "@/queries/receipts/keys";

/** The receipt details sheet's figures for one `RCV-n` code; idle when no code is known. */
export function useReceiptDetail(userId: string, receiptCode: string | undefined) {
  return useQuery({
    enabled: receiptCode !== undefined,
    queryFn: ({ signal }) => fetchReceiptDetail(userId, receiptCode ?? "", signal),
    queryKey: receiptKeys.detail(userId, receiptCode ?? ""),
  });
}
