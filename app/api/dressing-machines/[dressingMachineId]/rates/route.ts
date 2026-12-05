import { readMasterRateHistory } from "@/lib/api/master-rate-routes";

interface DressingMachineRatesRouteContext {
  params: Promise<{ dressingMachineId: string }>;
}

export async function GET(request: Request, { params }: DressingMachineRatesRouteContext) {
  const { dressingMachineId } = await params;
  return readMasterRateHistory(request, "dressing", dressingMachineId);
}
