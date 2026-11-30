import {
  OPERATION_SUMMARY_GROUPS,
  OPERATION_SUMMARY_LABELS,
} from "@/constants/record-presentation";
import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { processedSlabIds, successfulSlabIds } from "@/lib/factory/slab-scrap";
import { stockRate } from "@/lib/masters/master-costs";
import type { MasterData } from "@/lib/masters/master-data";
import type { OperationSummaryGroup } from "@/types/operation-summary";

function processingSummaryGroups(
  draft: FactoryDraft,
  values: Map<string, string>,
  master: MasterData
): OperationSummaryGroup[] {
  const consumables = draft.lines.filter((line) => line.values.item?.trim());
  const groups: OperationSummaryGroup[] = [
    {
      rows: [
        ["Process stage", values.get("Process stage") || "—"],
        ["Processing line", draft.labels?.machine || "—"],
      ],
      title: "Stage",
    },
    {
      rows: [
        ["Slabs selected", String(draft.selectedIds.length)],
        ["Slabs processed", String(processedSlabIds(draft).length)],
        ["Moving forward", String(successfulSlabIds(draft).length)],
        ["Scrapped", String(draft.scrappedIds?.length ?? 0)],
      ],
      title: "Slab outcome",
    },
    {
      rows:
        consumables.length > 0
          ? consumables.map((line) => [
              line.labels?.item ?? "",
              `${line.values.processedArea || "—"} ${stockRate(line, master).unit}`.trim(),
              line.id,
            ])
          : [["Consumables", "None added"]],
      title: "Consumables",
    },
  ];
  const cost = values.get("Processing cost");
  if (cost !== undefined)
    groups.push({ prominent: "Processing cost", rows: [["Processing cost", cost]], title: "Cost" });
  return groups;
}

export function getOperationSummaryGroups(
  section: FactorySectionId,
  draft: FactoryDraft,
  summary: [string, string][],
  master: MasterData
): OperationSummaryGroup[] {
  const values = new Map(summary);
  if (section === "lots") return [];
  if (section === "processing") return processingSummaryGroups(draft, values, master);
  if (section === "receiving") values.set("Blocks", String(draft.selectedIds.length));
  return OPERATION_SUMMARY_GROUPS[section].flatMap(({ labels, prominent, title }) => {
    const rows: [string, string][] = labels.flatMap((label) => {
      const value = values.get(label);
      return value === undefined
        ? []
        : [[OPERATION_SUMMARY_LABELS[label] ?? label, value] as [string, string]];
    });
    return rows.length > 0 ? [{ prominent, rows, title }] : [];
  });
}
