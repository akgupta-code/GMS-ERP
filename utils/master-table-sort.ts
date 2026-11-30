import {
  type MasterData,
  type MasterField,
  type MasterRecord,
  masterFieldText,
} from "@/lib/masters/master-data";
import { sortByDirection, type TableSort } from "@/utils/table-sort";

function isNumericMasterField(field: MasterField): boolean {
  return field.type === "number" || field.type === "integer" || field.type === "year";
}

function masterFieldSortValue(
  field: MasterField,
  record: MasterRecord,
  data: MasterData
): string | number {
  if (isNumericMasterField(field)) {
    const value = Number(record.values[field.key]);
    return Number.isFinite(value) ? value : Number.NEGATIVE_INFINITY;
  }
  return masterFieldText(field, record, data);
}

/** Orders the category's records by the active column before they are paged. */
export function sortMasterRecords(
  rows: MasterRecord[],
  sort: TableSort | null,
  fields: MasterField[],
  data: MasterData
): MasterRecord[] {
  const field = fields.find((item) => item.key === sort?.id);
  if (!(sort && field)) {
    return rows;
  }
  return sortByDirection(rows, sort, (record) => masterFieldSortValue(field, record, data));
}
