import type { Quarry, QuarryUsage } from "@/types/quarry";

interface QuarryRow {
  abbreviation: string;
  id: string;
  name: string;
  opening_block_number: number | string | null;
  opening_block_year: number | null;
  quarry_colours: { id: string; name: string; sort_order: number }[];
  version: number;
}

export function emptyQuarryUsage(): QuarryUsage {
  return { allocatedYears: [], colourIds: [], used: false };
}

export function mapQuarry(row: QuarryRow, usage: QuarryUsage = emptyQuarryUsage()): Quarry {
  return {
    abbreviation: row.abbreviation,
    colours: row.quarry_colours
      .slice()
      .sort((left, right) => left.sort_order - right.sort_order)
      .map(({ id, name, sort_order }) => ({ id, name, sortOrder: sort_order })),
    id: row.id,
    name: row.name,
    openingBlockNumber: row.opening_block_number === null ? null : Number(row.opening_block_number),
    openingBlockYear: row.opening_block_year,
    usage,
    version: row.version,
  };
}
