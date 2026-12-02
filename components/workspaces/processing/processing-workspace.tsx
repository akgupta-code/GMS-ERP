"use client";

import { type ReactNode, useCallback, useState } from "react";
import { ProcessingForm } from "@/components/forms/main/processing-form";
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
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useSlabScrap } from "@/hooks/use-slab-scrap";
import { canCreateRecord } from "@/lib/shell/access";
import { useDeleteProcessing } from "@/queries/processing/use-delete-processing";
import { useProcessingEditSource } from "@/queries/processing/use-processing-edit-source";
import type { ProcessingOverviewPendingBlock } from "@/types/processing-overview";
import type { ProcessingStart } from "@/types/production-reports";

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
  // The editor reads the entry it opens from the processing form read, so it never needs the
  // provider's whole record set, and a save writes the row and version that read returned.
  const editSource = useProcessingEditSource(userId);
  const workspace = useFactoryRecordEditor("processing", { editSource });
  const deleteProcessing = useDeleteProcessing(userId);
  const { setDetailsOpen, setSelectedId } = workspace;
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
  const [startingProcess, setStartingProcess] = useState<ProcessingStart>();
  const openForm = useCallback(() => {
    setStartingProcess(undefined);
    workspace.openForm();
  }, [workspace.openForm]);
  const startProcessing = useCallback(
    (block: ProcessingOverviewPendingBlock, stage: ProcessingStage) => {
      if (!canCreateRecord(workspace.role, "processing")) return;
      // The overview read selects the block's waiting slabs, in the form's own order.
      if (block.slabCodes.length === 0) {
        toast.add({ title: "No eligible slabs remain for this process", type: "error" });
        return;
      }
      if (workspace.openForm()) setStartingProcess({ selectedIds: block.slabCodes, stage });
    },
    [workspace.openForm, workspace.role]
  );
  return (
    <>
      <FactoryRecordWorkspace
        details={
          <ProcessingDetailsSheet
            onDelete={removal.request}
            onEdit={workspace.editSelectedRecord}
            record={workspace.selectedRecord}
          />
        }
        form={
          <ProcessingForm
            initialDraft={workspace.editingDraft}
            key={workspace.formKey}
            onCancel={workspace.cancelForm}
            onSave={workspace.saveOperation}
            startingProcess={startingProcess}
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
                    canCreate={canCreateRecord(workspace.role, "processing")}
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
                  onEdit={workspace.openEdit}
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
