import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { MasterData, MasterRecord } from "@/lib/masters/master-data";
import type { MasterSaveResult } from "@/types/master-data";

/**
 * One master category: its records, load state, mutations, and the server-derived "in use"
 * answers. Each category owns a module so the provider stays a thin assembler as masters are
 * integrated.
 */
export interface MasterCategorySource {
  error: string | null;
  isUsed: (record: MasterRecord) => boolean;
  pending: boolean;
  records: MasterRecord[];
  refresh: () => Promise<unknown>;
  remove: (record: MasterRecord) => Promise<string | null>;
  save: (record: MasterRecord, existing: boolean, data: MasterData) => Promise<MasterSaveResult>;
}

/** Factory records come from the server payload, never browser-local state. */
export const EMPTY_RECORDS: FactoryRecords = {
  blocks: [],
  bookings: [],
  lots: [],
  pieces: [],
  processing: [],
  receiving: [],
  sales: [],
  sawing: [],
  scrap: [],
  slabs: [],
};

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function mapById<T extends { id: string }>(rows: T[] | undefined): Map<string, T> {
  const map = new Map<string, T>();
  for (const row of rows ?? []) {
    map.set(row.id, row);
  }
  return map;
}
