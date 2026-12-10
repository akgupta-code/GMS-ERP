import { readPowerCostHistory } from "@/lib/api/master-rate-routes";

export function GET(request: Request) {
  return readPowerCostHistory(request);
}
