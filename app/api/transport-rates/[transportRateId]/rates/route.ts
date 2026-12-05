import { readMasterRateHistory } from "@/lib/api/master-rate-routes";

interface TransportRateRatesRouteContext {
  params: Promise<{ transportRateId: string }>;
}

export async function GET(request: Request, { params }: TransportRateRatesRouteContext) {
  const { transportRateId } = await params;
  return readMasterRateHistory(request, "transport", transportRateId);
}
