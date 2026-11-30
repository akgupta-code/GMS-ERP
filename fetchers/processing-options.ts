import { fetchClient } from "@/lib/api-utils";
import type { ProcessingOptions } from "@/types/processing-options";

export function fetchProcessingOptions(userId: string): Promise<ProcessingOptions> {
  return fetchClient("/api/processing-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}
