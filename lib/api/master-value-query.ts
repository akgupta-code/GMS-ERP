import "server-only";
import { z } from "zod";

const MAX_IDS = 200;

/** An empty parameter is absent; a present one must be a uuid. */
function parseUuid(text: string | null): string | null | undefined {
  if (text === null || text === "") {
    return null;
  }
  return z.uuid().safeParse(text).success ? text : undefined;
}

/** Rejects a duplicated single-value key and any key not in the allowlist. */
function allowsOnly(params: URLSearchParams, allowed: readonly string[]): boolean {
  const allowedKeys = new Set(allowed);
  for (const key of params.keys()) {
    if (!allowedKeys.has(key)) {
      return false;
    }
  }
  for (const key of allowed) {
    if (params.getAll(key).length > 1) {
      return false;
    }
  }
  return true;
}

/** `GET /api/quarry-colours?quarry=`: exactly one quarry. */
export function parseQuarryColoursQuery(params: URLSearchParams): { quarry: string } | null {
  if (!allowsOnly(params, ["quarry"])) {
    return null;
  }
  const quarry = parseUuid(params.get("quarry"));
  return quarry ? { quarry } : null;
}

/** `GET /api/delivery-charge?carrier=&quarry=`: both ids, each once. */
export function parseDeliveryChargeQuery(
  params: URLSearchParams
): { carrier: string; quarry: string } | null {
  if (!allowsOnly(params, ["carrier", "quarry"])) {
    return null;
  }
  const carrier = parseUuid(params.get("carrier"));
  const quarry = parseUuid(params.get("quarry"));
  return carrier && quarry ? { carrier, quarry } : null;
}

/** Every id a repeated parameter names, deduplicated; a malformed or too many is refused. */
function parseIds(params: URLSearchParams, key: string): string[] | null {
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

/** `GET /api/master-rates?dressing=&sawing=&lines=&consumable=`: four id lists. */
export function parseMasterRatesQuery(params: URLSearchParams): {
  consumables: string[];
  dressing: string[];
  lines: string[];
  sawing: string[];
} | null {
  if (!allowsOnly(params, ["dressing", "sawing", "lines", "consumable"])) {
    return null;
  }
  const dressing = parseIds(params, "dressing");
  const sawing = parseIds(params, "sawing");
  const lines = parseIds(params, "lines");
  const consumables = parseIds(params, "consumable");
  if (!(dressing && sawing && lines && consumables)) {
    return null;
  }
  return { consumables, dressing, lines, sawing };
}
