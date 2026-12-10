import "server-only";
import { z } from "zod";
import type { MasterRateScheduleQuery } from "@/types/master-rate";

const MAX_IDS = 200;
const ALLOWED_KEYS = new Set(["carrier", "consumable", "dressing", "power", "quarry", "sawing"]);

/** A single id: an absent or empty parameter is `null`; a repeated or malformed one is refused. */
function singleId(params: URLSearchParams, key: string): string | null | undefined {
  const values = params.getAll(key);
  if (values.length > 1) {
    return undefined;
  }
  const [value] = values;
  if (value === undefined || value === "") {
    return null;
  }
  return z.uuid().safeParse(value).success ? value : undefined;
}

/** Every id a repeated parameter names, deduplicated; a malformed or too many is refused. */
function idList(params: URLSearchParams, key: string): string[] | null {
  const values = params.getAll(key);
  if (values.length > MAX_IDS) {
    return null;
  }
  const ids = new Set<string>();
  for (const value of values) {
    if (!z.uuid().safeParse(value).success) {
      return null;
    }
    ids.add(value);
  }
  return [...ids];
}

/**
 * `GET /api/master-rate-schedules?dressing=&sawing=&consumable=&carrier=&quarry=&power=1`. A carrier
 * and a quarry come together. `power=1` adds the factory-wide power rows. Unknown parameters are
 * refused.
 */
export function parseMasterRateScheduleQuery(
  params: URLSearchParams
): MasterRateScheduleQuery | null {
  for (const key of params.keys()) {
    if (!ALLOWED_KEYS.has(key)) {
      return null;
    }
  }
  const carrierId = singleId(params, "carrier");
  const quarryId = singleId(params, "quarry");
  if (carrierId === undefined || quarryId === undefined) {
    return null;
  }
  if ((carrierId === null) !== (quarryId === null)) {
    return null;
  }
  const dressingIds = idList(params, "dressing");
  const sawingIds = idList(params, "sawing");
  const consumableIds = idList(params, "consumable");
  if (dressingIds === null || sawingIds === null || consumableIds === null) {
    return null;
  }
  const power = params.get("power");
  if (power !== null && power !== "1") {
    return null;
  }
  return { carrierId, consumableIds, dressingIds, power: power === "1", quarryId, sawingIds };
}
