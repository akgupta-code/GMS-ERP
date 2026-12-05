import { applyMasterRate } from "@/lib/api/master-rate-routes";

interface TransportRateRatesRouteContext {
  params: Promise<{ transportRateId: string }>;
}

export async function POST(request: Request, { params }: TransportRateRatesRouteContext) {
  const { transportRateId } = await params;
  return applyMasterRate(request, "transport", transportRateId);
}
