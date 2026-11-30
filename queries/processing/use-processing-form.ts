import { useQuery } from "@tanstack/react-query";
import { fetchProcessingForm } from "@/fetchers/processing-form";
import { processingKeys } from "@/queries/processing/keys";

/**
 * The processing form reads its candidates once, when it opens. The context holds every waiting
 * stage's pieces, so changing the stage re-derives the picker in the browser without a request.
 */
export function useProcessingForm(userId: string, processingCode: string | undefined) {
  return useQuery({
    queryFn: ({ signal }) => fetchProcessingForm(userId, processingCode, signal),
    queryKey: processingKeys.form(userId, processingCode),
  });
}
