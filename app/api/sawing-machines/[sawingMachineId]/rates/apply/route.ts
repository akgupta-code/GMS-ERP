import { applyMasterRate } from "@/lib/api/master-rate-routes";

interface SawingMachineRatesRouteContext {
  params: Promise<{ sawingMachineId: string }>;
}

export async function POST(request: Request, { params }: SawingMachineRatesRouteContext) {
  const { sawingMachineId } = await params;
  return applyMasterRate(request, "sawing", sawingMachineId);
}
