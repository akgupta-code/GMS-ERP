import { previewMasterRate } from "@/lib/api/master-rate-routes";

interface DressingMachineRatesRouteContext {
  params: Promise<{ dressingMachineId: string }>;
}

export async function POST(request: Request, { params }: DressingMachineRatesRouteContext) {
  const { dressingMachineId } = await params;
  return previewMasterRate(request, "dressing", dressingMachineId);
}
