import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";

export interface PurchaseRecordGroup {
  id: string;
  purchaseId?: string;
  records: FactoryRecord[];
  totalCount: number;
}

export function getPurchaseGroupLabel(group: PurchaseRecordGroup): string {
  return group.purchaseId ? `Purchase ${formatFactoryCode(group.purchaseId)}` : "Individual block";
}

export function getPurchaseFocusState(
  groupId: string,
  focusedPurchaseId: string | null
): "active" | "dimmed" | undefined {
  if (focusedPurchaseId === null) {
    return undefined;
  }
  return groupId === focusedPurchaseId ? "active" : "dimmed";
}
