import { previewMasterRate } from "@/lib/api/master-rate-routes";

interface SawingMachineRatesRouteContext {
  params: Promise<{ sawingMachineId: string }>;
}

export async function POST(request: Request, { params }: SawingMachineRatesRouteContext) {
  const { sawingMachineId } = await params;
  return previewMasterRate(request, "sawing", sawingMachineId);
}
