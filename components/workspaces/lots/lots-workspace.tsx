"use client";

import { type ReactNode, useCallback, useState } from "react";
import { InventoryForm } from "@/components/forms/main/inventory-form";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { InventoryOrganiseDialog } from "@/components/modals/inventory-organise-dialog";
import { LotTransferDialog } from "@/components/modals/lot-transfer-dialog";
import { SaleBookingCustomerDialog } from "@/components/modals/sale-booking-customer-dialog";
import { SlabScrapDialog } from "@/components/modals/slab-scrap-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { InventoryDetailsSheet } from "@/components/sheets/inventory-details-sheet";
import { toast } from "@/components/ui/toast";
import { InventoryWorkspace } from "@/components/workspaces/lots/inventory-workspace";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { BOOKINGS_PATH } from "@/constants/erp-navigation";
import { useCommandRequestId } from "@/hooks/use-command-request-id";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useLotSlabCommands } from "@/hooks/use-lot-slab-commands";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useSlabScrap } from "@/hooks/use-slab-scrap";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { canCreateRecord, canEditSection } from "@/lib/shell/access";
import type { LotAllocationInput } from "@/lib/validations/lot-allocation";
import type { LotTransferInput } from "@/lib/validations/lot-transfer";
import { useInventoryOverview } from "@/queries/inventory-overview/use-inventory-overview";
import { useDeleteLot } from "@/queries/lots/use-delete-lot";
import { useLotEditSource } from "@/queries/lots/use-lot-edit-source";
import { useLotImages } from "@/queries/lots/use-lot-images";
import type { FactoryWriteTarget } from "@/types/factory-edit-record";
import type { LotWriteTargets } from "@/types/lot-form-context";
import { pluralize } from "@/utils/pluralize";
import { getWorkspaceEntryPath } from "@/utils/workspace-route";

interface LotsWorkspaceProps {
  /** Route Start measurement opens with the chosen customer and lot; defaults to `/bookings`. */
  bookingsPath?: string;
}

/** Mounts the scrap controller and its dialog around the workspace body. */
function LotsScrapControls({ children }: { children: (onScrap: () => void) => ReactNode }) {
  const scrap = useSlabScrap();
  return (
    <>
      {children(scrap.openScrap)}
      <SlabScrapDialog onOpenChange={scrap.onOpenChange} onSave={scrap.onSave} open={scrap.open} />
    </>
  );
}

export function LotsWorkspace({ bookingsPath = BOOKINGS_PATH }: LotsWorkspaceProps) {
  const userId = useSessionUserId();
  const { addLotSlabs, transferLotSlabs: moveLotSlabs } = useLotSlabCommands();
  // The lot form edits its images, so its draft opens with the bodies the route already reads.
  const { data: lotImages } = useLotImages(userId);
  // The editor reads the lot it opens from the lot form context, so it never needs the provider's
  // whole record set, and a save writes the row and version that read returned.
  const editSource = useLotEditSource(userId, lotImages);
  const workspace = useFactoryRecordEditor("lots", { editSource });
  const { role, setDetailsOpen, setSelectedId } = workspace;
  const deleteLot = useDeleteLot(userId);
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
      await deleteLot.mutateAsync({
        lotId: target.id,
        reference: record.id,
        version: target.version,
      });
    },
  });
  // The cards above the table already read the pending blocks; the organise action checks them.
  const { data: inventoryOverview } = useInventoryOverview(userId);
  const { complete: completeAdd, requestIdFor: addRequestIdFor } = useCommandRequestId();
  const { complete: completeTransfer, requestIdFor: transferRequestIdFor } = useCommandRequestId();
  const navigate = useWorkspaceNavigation();
  const [organisingBlock, setOrganisingBlock] = useState<string | null>(null);
  const [startingSlabIds, setStartingSlabIds] = useState<string[]>();
  const [transferLotId, setTransferLotId] = useState<string | null>(null);
  const [bookingLotId, setBookingLotId] = useState<string | null>(null);
  const [focusQuotedPrice, setFocusQuotedPrice] = useState(false);
  const openEdit = useCallback(
    (record: FactoryRecord) => {
      setFocusQuotedPrice(false);
      workspace.openEdit(record);
    },
    [workspace.openEdit]
  );
  const openQuoteEdit = useCallback(
    (record: FactoryRecord) => {
      setFocusQuotedPrice(true);
      workspace.openEdit(record);
    },
    [workspace.openEdit]
  );
  const openForm = useCallback(() => {
    setFocusQuotedPrice(false);
    setStartingSlabIds(undefined);
    setOrganisingBlock(null);
    workspace.openForm();
  }, [workspace.openForm]);
  const editSelectedRecord = useCallback(() => {
    setFocusQuotedPrice(false);
    workspace.editSelectedRecord();
  }, [workspace.editSelectedRecord]);
  const organise = useCallback(
    (blockCode: string) => {
      if (!canCreateRecord(role, "lots")) return;
      const block = inventoryOverview?.pending.find((item) => item.blockCode === blockCode);
      if (!block || block.slabCount === 0) {
        toast.add({ title: "No polished slabs remain to organise for this block", type: "error" });
        return;
      }
      setOrganisingBlock(blockCode);
      setDetailsOpen(false);
    },
    [inventoryOverview, role, setDetailsOpen]
  );
  const closeOrganise = useCallback((open: boolean) => {
    if (!open) setOrganisingBlock(null);
  }, []);
  const createLot = useCallback(
    (selectedIds: string[]) => {
      if (!workspace.openForm()) return;
      setOrganisingBlock(null);
      setStartingSlabIds(selectedIds);
    },
    [workspace.openForm]
  );
  const saveAllocation = useCallback(
    async (input: LotAllocationInput, target?: FactoryWriteTarget) => {
      if (!canEditSection(role, "lots")) throw new Error("You cannot add slabs to inventory lots.");
      const requestId = addRequestIdFor(`${input.destinationLotId}|${input.selectedIds.join(",")}`);
      const { lotCode } = await addLotSlabs({
        lotCode: input.destinationLotId,
        requestId,
        slabCodes: input.selectedIds,
        ...(target === undefined ? {} : { target }),
      });
      completeAdd();
      setOrganisingBlock(null);
      setSelectedId(lotCode);
      toast.add({
        title: `${pluralize(input.selectedIds.length, "slab")} added to ${formatFactoryCode(lotCode)}`,
        type: "success",
      });
    },
    [addLotSlabs, addRequestIdFor, completeAdd, role, setSelectedId]
  );
  const openTransfer = useCallback(
    (lot: FactoryRecord) => {
      if (!canEditSection(role, "lots")) return;
      setDetailsOpen(false);
      setTransferLotId(lot.id);
    },
    [role, setDetailsOpen]
  );
  const closeTransfer = useCallback((open: boolean) => {
    if (!open) setTransferLotId(null);
  }, []);
  const saveTransfer = useCallback(
    async (input: LotTransferInput, targets: LotWriteTargets) => {
      if (!canEditSection(role, "lots")) throw new Error("You cannot move slabs between lots.");
      const requestId = transferRequestIdFor(
        `${input.sourceLotId}|${input.destinationLotId}|${input.selectedIds.join(",")}`
      );
      const { destinationCode } = await moveLotSlabs({
        destinationCode: input.destinationLotId,
        ...(targets.destination === undefined ? {} : { destination: targets.destination }),
        requestId,
        slabCodes: input.selectedIds,
        ...(targets.source === undefined ? {} : { source: targets.source }),
        sourceCode: input.sourceLotId,
      });
      completeTransfer();
      setTransferLotId(null);
      setSelectedId(destinationCode);
      toast.add({
        title: `${pluralize(input.selectedIds.length, "slab")} moved to ${formatFactoryCode(destinationCode)}`,
        type: "success",
      });
    },
    [completeTransfer, moveLotSlabs, role, setSelectedId, transferRequestIdFor]
  );
  const startMeasurement = useCallback(
    (lot: FactoryRecord) => {
      if (lot.status !== "Available") return;
      setDetailsOpen(false);
      setBookingLotId(lot.id);
    },
    [setDetailsOpen]
  );
  const closeBookingCustomer = useCallback((open: boolean) => {
    if (!open) setBookingLotId(null);
  }, []);
  const continueBooking = useCallback(
    (customerId: string) => {
      if (!bookingLotId) return;
      setBookingLotId(null);
      navigate(
        getWorkspaceEntryPath({ action: "booking", customerId, lotId: bookingLotId }, bookingsPath)
      );
    },
    [bookingLotId, bookingsPath, navigate]
  );
  return (
    <FactoryRecordWorkspace
      details={
        <InventoryDetailsSheet
          onDelete={removal.request}
          onEdit={editSelectedRecord}
          onMoveSlabs={openTransfer}
          onStartMeasurement={startMeasurement}
          record={workspace.selectedRecord}
        />
      }
      form={
        <InventoryForm
          focusQuotedPrice={focusQuotedPrice}
          initialDraft={workspace.editingDraft}
          key={workspace.formKey}
          onCancel={workspace.cancelForm}
          onSave={workspace.saveOperation}
          startingSlabIds={startingSlabIds}
        />
      }
      overlays={
        <>
          <DeleteRecordDialog {...removal.dialog} />
          <LotTransferDialog
            onOpenChange={closeTransfer}
            onSave={saveTransfer}
            sourceLotId={transferLotId}
          />
          <InventoryOrganiseDialog
            blockCode={organisingBlock}
            onCreateLot={createLot}
            onOpenChange={closeOrganise}
            onSave={saveAllocation}
          />
          <SaleBookingCustomerDialog
            onContinue={continueBooking}
            onOpenChange={closeBookingCustomer}
            open={bookingLotId !== null}
          />
        </>
      }
      table={
        <LotsScrapControls>
          {(onScrap) => (
            <InventoryWorkspace
              filters={workspace.filters}
              loading={workspace.isLoading}
              onDelete={removal.request}
              onEdit={openEdit}
              onFiltersChange={workspace.setFilters}
              onNewBlock={openForm}
              onOrganise={organise}
              onScrap={onScrap}
              onSelect={workspace.selectRecord}
              onSetQuotedPrice={openQuoteEdit}
              onStartMeasurement={startMeasurement}
              pendingCount={workspace.tableProps.pendingCount}
              selectedId={workspace.selectedId}
            />
          )}
        </LotsScrapControls>
      }
      workspace={workspace}
    />
  );
}
