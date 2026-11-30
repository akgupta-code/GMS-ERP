import { fetchClient } from "@/lib/api-utils";
import type { DeliveryCharge, MasterRate, MasterRateIds, QuarryColour } from "@/types/master-value";

/** One quarry's colours, for the colour picker and its single-colour autofill. */
export function fetchQuarryColours(
  userId: string,
  quarryId: string,
  signal: AbortSignal
): Promise<QuarryColour[]> {
  const query = new URLSearchParams({ quarry: quarryId });
  return fetchClient<{ colours: QuarryColour[] }>(`/api/quarry-colours?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  }).then((data) => data.colours);
}

/** Whether a carrier/quarry pair has a delivery charge, and its rate for an administrator. */
export function fetchDeliveryCharge(
  userId: string,
  carrierId: string,
  quarryId: string,
  signal: AbortSignal
): Promise<DeliveryCharge> {
  const query = new URLSearchParams({ carrier: carrierId, quarry: quarryId });
  return fetchClient<DeliveryCharge>(`/api/delivery-charge?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** The names and rates of the master rows one draft picked. */
export function fetchMasterRates(
  userId: string,
  ids: MasterRateIds,
  signal: AbortSignal
): Promise<MasterRate[]> {
  const query = new URLSearchParams();
  for (const id of ids.dressing) query.append("dressing", id);
  for (const id of ids.sawing) query.append("sawing", id);
  for (const id of ids.lines) query.append("lines", id);
  for (const id of ids.consumables) query.append("consumable", id);
  return fetchClient<{ rows: MasterRate[] }>(`/api/master-rates?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  }).then((data) => data.rows);
}
