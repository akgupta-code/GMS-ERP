import { previewPowerCost } from "@/lib/api/master-rate-routes";

export function POST(request: Request) {
  return previewPowerCost(request);
}
