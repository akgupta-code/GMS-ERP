"use client";

import { type ReactNode, useCallback } from "react";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { SlabScrapDialog } from "@/components/modals/slab-scrap-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { ProcessingDetailsSheet } from "@/components/sheets/processing-details-sheet";
import { ProcessingTable } from "@/components/tables/processing-table";
import { toast } from "@/components/ui/toast";
import { ProcessingOverview } from "@/components/workspaces/processing/processing-overview";
import { ProductionWorkspace } from "@/components/workspaces/production/production-workspace";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import type { ProcessingStage } from "@/constants/consumables";
import { PROCESSING_PATH } from "@/constants/erp-navigation";
import { useFactoryListRoutes } from "@/hooks/use-factory-list-routes";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useSlabScrap } from "@/hooks/use-slab-scrap";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";
import { canCreateRecord } from "@/lib/shell/access";
import { useDeleteProcessing } from "@/queries/processing/use-delete-processing";
import type { ProcessingOverviewPendingBlock } from "@/types/processing-overview";
import { getFormRoutePath } from "@/utils/form-route";

/** Mounts the scrap controller and its dialog around the workspace body. */
function ProcessingScrapControls({ children }: { children: (onScrap: () => void) => ReactNode }) {
  const scrap = useSlabScrap();
  return (
    <>
      {children(scrap.openScrap)}
      <SlabScrapDialog onOpenChange={scrap.onOpenChange} onSave={scrap.onSave} open={scrap.open} />
    </>
  );
}

export function ProcessingWorkspace() {
  const userId = useSessionUserId();
  const { editSelectedRecord, openEdit, openForm, workspace } = useFactoryListRoutes(
    "processing",
    PROCESSING_PATH
  );
  const navigate = useWorkspaceNavigation();
  const deleteProcessing = useDeleteProcessing(userId);
  const { role, setDetailsOpen, setSelectedId } = workspace;
  const removal = useRecordDelete({
    onDeleted: () => {
      setDetailsOpen(false);
      setSelectedId(null);
    },
    remove: async (record) => {
      const target = record.rowData?.target;
      if (!target) {
        throw new Error("This record cannot be deleted from here.");
      }
      await deleteProcessing.mutateAsync({
        processingId: target.id,
        reference: record.id,
        version: target.version,
      });
    },
  });
  // The form reads the block's waiting slabs itself, so the route carries only the block and stage.
  const startProcessing = useCallback(
    (block: ProcessingOverviewPendingBlock, stage: ProcessingStage) => {
      if (!canCreateRecord(role, "processing")) return;
      // The overview read selects the block's waiting slabs, in the form's own order.
      if (block.slabCodes.length === 0) {
        toast.add({ title: "No eligible slabs remain for this process", type: "error" });
        return;
      }
      navigate(
        getFormRoutePath(PROCESSING_PATH, {
          extra: { block: block.blockCode, stage },
          mode: "new",
        })
      );
    },
    [navigate, role]
  );
  return (
    <>
      <FactoryRecordWorkspace
        details={
          <ProcessingDetailsSheet
            onDelete={removal.request}
            onEdit={editSelectedRecord}
            record={workspace.selectedRecord}
          />
        }
        table={
          <ProcessingScrapControls>
            {(onScrap) => (
              <ProductionWorkspace
                loading={workspace.isLoading}
                onNewBlock={openForm}
                onScrap={onScrap}
                overview={
                  <ProcessingOverview
                    canCreate={canCreateRecord(role, "processing")}
                    loading={workspace.isLoading}
                    onStart={startProcessing}
                  />
                }
                pendingCount={workspace.tableProps.pendingCount}
                section="processing"
              >
                <ProcessingTable
                  {...workspace.tableProps}
                  embedded
                  onDelete={removal.request}
                  onEdit={openEdit}
                  onNewBlock={openForm}
                  onScrap={onScrap}
                />
              </ProductionWorkspace>
            )}
          </ProcessingScrapControls>
        }
        workspace={workspace}
      />
      <DeleteRecordDialog {...removal.dialog} />
    </>
  );
}
