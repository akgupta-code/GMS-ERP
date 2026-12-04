import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { factorySections } from "@/lib/factory/data";

const workspaceSections = [
  ...factorySections,
  "bookings",
  "daybook",
  "dispatches",
  "masters",
  "scrap",
  "trace",
] as const;
export type WorkspaceSection = (typeof workspaceSections)[number];
export const workspaceConfig = {
  ...RECORD_SECTION_CONFIG,
  blocks: {
    ...RECORD_SECTION_CONFIG.blocks,
    label: "Blocks",
  },
  daybook: {
    label: "Day book",
  },
  masters: {
    description: "Manage quarries and their colours, carriers, machinery, supplies, and rates.",
    label: "Master Data",
  },
  scrap: {
    description: "Scrapped slabs grouped by quarry and colour, without lots.",
    label: "Scrap Inventory",
  },
  trace: {
    description: "One block's flow from receipt to lots, bookings and sales.",
    label: "Trace",
  },
};
