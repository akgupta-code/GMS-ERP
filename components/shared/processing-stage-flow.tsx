import { PROCESSING_STAGES, type ProcessingStage } from "@/constants/consumables";

export function getProcessingStageNumber(stage: string): number {
  return PROCESSING_STAGES.indexOf(stage as ProcessingStage) + 1;
}
