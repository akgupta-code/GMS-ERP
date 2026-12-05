import { useMutation, useQueryClient } from "@tanstack/react-query";
import { previewMasterRateChange } from "@/fetchers/master-rates";
import { masterRateKeys } from "@/queries/master-rates/keys";
import type {
  MasterRateChangeInput,
  MasterRateSummary,
  RatedMasterKind,
} from "@/types/master-rate";

interface PreviewMasterRateChangeVariables {
  input: MasterRateChangeInput;
  kind: RatedMasterKind;
  ownerId: string;
}

/**
 * The figures of a proposed change. A preview writes nothing and is not cached. A refused preview
 * may mean the rows moved, so the histories are read again and the next review uses their versions.
 */
export function usePreviewMasterRateChange(userId: string) {
  const queryClient = useQueryClient();
  return useMutation<MasterRateSummary, Error, PreviewMasterRateChangeVariables>({
    mutationFn: ({ input, kind, ownerId }) => previewMasterRateChange(userId, kind, ownerId, input),
    onError: () => queryClient.invalidateQueries({ queryKey: masterRateKeys.histories(userId) }),
  });
}
