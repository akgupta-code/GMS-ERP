import { readMasterRateHistory } from "@/lib/api/master-rate-routes";

interface ConsumableRatesRouteContext {
  params: Promise<{ consumableId: string }>;
}

export async function GET(request: Request, { params }: ConsumableRatesRouteContext) {
  const { consumableId } = await params;
  return readMasterRateHistory(request, "consumable", consumableId);
}
