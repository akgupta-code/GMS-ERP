import { readSaleCostNotes } from "@/lib/api/master-rate-routes";

interface SaleCostNotesRouteContext {
  params: Promise<{ saleId: string }>;
}

export async function GET(request: Request, { params }: SaleCostNotesRouteContext) {
  const { saleId } = await params;
  return readSaleCostNotes(request, saleId);
}
