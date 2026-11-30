import { CONSUMABLE_TYPE_BY_STAGE, PROCESSING_STAGES } from "@/constants/consumables";
import type { FactoryLine } from "@/lib/factory/factory-operations";
import type { MasterData, MasterRecord } from "@/lib/masters/master-data";

export function getProcessingConsumableType(stage: string) {
  const processingStage = PROCESSING_STAGES.find((value) => value === stage);
  return processingStage ? CONSUMABLE_TYPE_BY_STAGE[processingStage] : undefined;
}

export function getProcessingConsumableIds(stage: string, consumables: MasterRecord[]): string[] {
  const type = getProcessingConsumableType(stage);
  if (!type) {
    return [];
  }
  return consumables.filter((record) => record.values.type === type).map((record) => record.id);
}

export function resetIneligibleConsumables(
  lines: FactoryLine[],
  stage: string,
  data: MasterData
): FactoryLine[] {
  const eligibleIds = new Set(getProcessingConsumableIds(stage, data.stock));
  return lines.map((line) => {
    if (!eligibleIds.has(line.values.item)) {
      const { item: _item, ...labels } = line.labels ?? {};
      return {
        ...line,
        ...(Object.keys(labels).length > 0 ? { labels } : { labels: undefined }),
        values: { item: "", processedArea: "" },
      };
    }
    const values: Record<string, string> = { ...line.values, processedArea: "" };
    return { ...line, values };
  });
}
