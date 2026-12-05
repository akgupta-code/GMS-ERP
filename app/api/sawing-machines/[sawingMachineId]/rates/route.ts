import { readMasterRateHistory } from "@/lib/api/master-rate-routes";

interface SawingMachineRatesRouteContext {
  params: Promise<{ sawingMachineId: string }>;
}

export async function GET(request: Request, { params }: SawingMachineRatesRouteContext) {
  const { sawingMachineId } = await params;
  return readMasterRateHistory(request, "sawing", sawingMachineId);
}
