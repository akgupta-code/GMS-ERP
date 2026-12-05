import { readMasterRateSchedules } from "@/lib/api/master-rate-routes";

export function GET(request: Request) {
  return readMasterRateSchedules(request);
}
