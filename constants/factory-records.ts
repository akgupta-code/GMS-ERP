import type { FactorySectionId } from "@/lib/factory/data";

export const FACTORY_RECORD_TIMESTAMP_KEYS: Partial<Record<FactorySectionId, string>> = {
  lots: "stocked",
  pieces: "dressed",
  processing: "started",
  receiving: "received",
  sawing: "in",
};
