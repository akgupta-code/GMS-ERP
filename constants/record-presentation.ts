import type { FactorySectionId } from "@/lib/factory/data";
import type { OperationSummaryGroupDefinition } from "@/types/operation-summary";

export const SAWING_OUTPUT_DIFFERENCE_THRESHOLD = 3;

export const RECORD_TABLE_DEFAULT_HIDDEN = {
  dressing: ["Machine", "Cuts"],
  inventory: [
    "Source quarry",
    "Total slabs",
    "Reserved slabs",
    "Avg. cost / sq. ft.",
    "Slabs by L × H (in)",
  ],
  processing: ["Consumables"],
  sawing: ["Thickness", "Dimensional wastage"],
} as const;

export const SALE_VALUE_FIELDS = ["Sale price / sq. ft.", "Sale total"];
export const SALE_EARNINGS_FIELDS = ["Allocated cost", "Net earnings"];

export const RECORD_TABLE_COLUMN_LABELS: Record<string, string> = {
  "Available slabs": "Stock",
  "Good slabs": "Slab outcome",
  "Input dimensions": "Input",
  "Output pieces": "Output",
  "Slab UINs": "Selection",
};

export const NUMERIC_RECORD_TABLE_COLUMNS = [
  "Actual dimensions",
  "Actual received volume",
  "Actual sq. ft.",
  "Available slabs",
  "Allocated cost",
  "Allowance",
  "Area",
  "Avg. selling price",
  "Avg. cost / sq. ft.",
  "Billed quantity",
  "Billed sq. ft.",
  "Chargeable sq. ft.",
  "Cumulative sq. ft.",
  "Cuts",
  "Difference",
  "Dimensional wastage",
  "Dressed volume",
  "Dressing cost",
  "Dressing wastage",
  "Duration",
  "Dispatched slabs",
  "Dispatched value",
  "Good slabs",
  "Input dimensions",
  "Input volume",
  "Net earnings",
  "Original dimensions",
  "Output / ideal",
  "Output area",
  "Output pieces",
  "Output volume",
  "Price / unit",
  "Production cost",
  "Processing cost",
  "Purchase cost",
  "Quantity variance",
  "Quoted price / sq. ft.",
  "Reserved slabs",
  "Remaining actual sq. ft.",
  "Remaining billed sq. ft.",
  "Remaining slabs",
  "Remaining value",
  "Sale value",
  "Sale price / sq. ft.",
  "Sale total",
  "Sawing cost",
  "Sawing wastage",
  "Scrapped slabs",
  "Slab dimensions",
  "Slab volume",
  "Thickness",
  "Total slabs",
  "Transport charge",
] as const;

export const OPERATION_SUMMARY_GROUPS: Record<
  Exclude<FactorySectionId, "lots" | "processing">,
  OperationSummaryGroupDefinition[]
> = {
  blocks: [
    { labels: ["Purchase batch", "Unit"], title: "Purchase" },
    {
      labels: [
        "Billed quantity",
        "Actual dimensions",
        "Actual received volume",
        "Quantity variance",
      ],
      title: "Material",
    },
    { labels: ["Price / unit", "Purchase cost"], prominent: "Purchase cost", title: "Cost" },
  ],
  pieces: [
    { labels: ["Output pieces", "Dressed volume"], title: "Output" },
    { labels: ["Input volume", "Dressing wastage"], title: "Volume" },
    { labels: ["Dressing cost"], prominent: "Dressing cost", title: "Cost" },
  ],
  receiving: [
    { labels: ["Source quarry", "Received date + time"], title: "Delivery" },
    { labels: ["Blocks", "Actual received volume"], title: "Received material" },
    { labels: ["Transport charge"], prominent: "Transport charge", title: "Cost" },
  ],
  sales: [
    { labels: ["Pieces selected", "Actual sq. ft."], title: "Selection" },
    {
      labels: ["Billed sq. ft.", "Difference", "Allowance", "Chargeable sq. ft."],
      title: "Billing",
    },
    {
      labels: ["Sale price / sq. ft.", "Sale total"],
      prominent: "Sale total",
      title: "Sale value",
    },
    { labels: ["Allocated cost", "Net earnings"], prominent: "Net earnings", title: "Earnings" },
  ],
  sawing: [
    { labels: ["Output / ideal", "Output area", "Duration"], title: "Production" },
    {
      labels: [
        "Input volume",
        "Output volume",
        "Dimensional wastage",
        "Other sawing loss",
        "Sawing wastage",
      ],
      title: "Material yield",
    },
    { labels: ["Sawing tariff", "Sawing cost"], prominent: "Sawing cost", title: "Cost" },
  ],
  slabs: [
    { labels: ["Slab dimensions", "Area", "Slab volume"], title: "Slab" },
    {
      labels: ["Source slab dimensions", "Source quarry", "Source piece", "Dimensional wastage"],
      title: "Source & yield",
    },
    { labels: ["Accumulated cost"], prominent: "Accumulated cost", title: "Cost" },
  ],
};

export const OPERATION_SUMMARY_LABELS: Record<string, string> = {
  "Actual sq. ft.": "Actual area · sq. ft.",
  "Billed sq. ft.": "Billed area · sq. ft.",
  "Chargeable sq. ft.": "Chargeable area · sq. ft.",
  "Output / ideal": "Slabs produced / ideal",
  "Pieces selected": "Selected slabs",
  "Received date + time": "Received",
  "Sawing tariff": "Rate / sq. ft.",
  "Sawing wastage": "Total wastage",
};
