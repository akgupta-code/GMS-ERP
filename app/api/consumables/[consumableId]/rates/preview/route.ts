import { previewMasterRate } from "@/lib/api/master-rate-routes";

interface ConsumableRatesRouteContext {
  params: Promise<{ consumableId: string }>;
}

export async function POST(request: Request, { params }: ConsumableRatesRouteContext) {
  const { consumableId } = await params;
  return previewMasterRate(request, "consumable", consumableId);
}
