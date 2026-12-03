"use client";

import { ArrowRightIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MouseEvent, useCallback } from "react";
import { BlockPurchaseEditForm } from "@/components/forms/main/block-purchase-edit-form";
import { PurchaseBatchForm } from "@/components/forms/main/purchase-batch-form";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { BlockPurchaseDetailsSheet } from "@/components/sheets/block-purchase-details-sheet";
import { BlockPurchaseTable } from "@/components/tables/block-purchase-table";
import { BlocksOverview } from "@/components/workspaces/blocks/blocks-overview";
import { ProductionWorkspace } from "@/components/workspaces/production/production-workspace";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { BLOCK_RECORD_LINKS, BLOCKS_RECEIVED_PATH } from "@/constants/erp-navigation";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useBlockPurchaseEditSource } from "@/hooks/use-purchase-receiving-edit-source";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";
import { useDeletePurchase } from "@/queries/purchases/use-delete-purchase";
import { getWorkspaceEntryPath } from "@/utils/workspace-route";

interface BlockRecordLink {
  href: string;
  icon: LucideIcon;
  label: string;
}

interface BlocksWorkspaceProps {
  formDrafts?: boolean;
  page?: "overview" | "purchases";
  /** Route Start receiving; defaults to `/blocks/received`. */
  receivingPath?: string;
  /** Record-page links; defaults to the block routes. */
  recordLinks?: readonly BlockRecordLink[];
}

export function BlocksWorkspace({
  formDrafts = true,
  page = "overview",
  receivingPath = BLOCKS_RECEIVED_PATH,
  recordLinks = BLOCK_RECORD_LINKS,
}: BlocksWorkspaceProps) {
  const userId = useSessionUserId();
  const editSource = useBlockPurchaseEditSource(userId);
  const workspace = useFactoryRecordEditor("blocks", { editSource });
  const { editingDraft } = workspace;
  const deletePurchase = useDeletePurchase(userId);
  const { setDetailsOpen, setSelectedId } = workspace;
  // A purchase is deleted whole, so the dialog names its PUR reference, not one of its blocks.
  const removal = useRecordDelete({
    onDeleted: () => {
      setDetailsOpen(false);
      setSelectedId(null);
    },
    referenceOf: (record) => record.operation?.purchaseId ?? record.id,
    remove: async (record) => {
      const target = record.rowData?.target;
      if (!target) {
        throw new Error("This record cannot be deleted from here.");
      }
      await deletePurchase.mutateAsync({
        purchaseId: target.id,
        reference: record.id,
        version: target.version,
      });
    },
  });
  const navigate = useWorkspaceNavigation();
  const pathname = usePathname();
  const receive = useCallback(
    () => navigate(getWorkspaceEntryPath({ action: "new", from: pathname }, receivingPath)),
    [navigate, pathname, receivingPath]
  );
  const openRecords = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      navigate(event.currentTarget.pathname);
    },
    [navigate]
  );
  return (
    <>
      <FactoryRecordWorkspace
        details={
          <BlockPurchaseDetailsSheet
            onDelete={removal.request}
            onEdit={workspace.editSelectedRecord}
            record={workspace.selectedRecord}
          />
        }
        fixedTable={page === "purchases" && workspace.view === "table"}
        form={
          editingDraft ? (
            <BlockPurchaseEditForm
              initialDraft={editingDraft}
              key={workspace.formKey}
              onCancel={workspace.cancelForm}
              onSave={workspace.saveOperation}
            />
          ) : (
            <PurchaseBatchForm
              key={workspace.formKey}
              onCancel={workspace.cancelForm}
              onSave={workspace.saveOperation}
            />
          )
        }
        formDrafts={formDrafts}
        overview={
          page === "overview" ? (
            <ProductionWorkspace
              loading={workspace.isLoading}
              onNewBlock={workspace.openForm}
              onReceive={receive}
              pendingCount={workspace.tableProps.pendingCount}
              section="blocks"
            >
              <BlocksOverview loading={workspace.isLoading} />
              <nav
                aria-label="Block records"
                className="mt-6 grid w-full gap-2 sm:max-w-xl sm:grid-cols-2"
              >
                {recordLinks.map((link) => (
                  <Link
                    className="group flex min-h-14 min-w-0 items-center gap-3 border bg-card p-3 transition-colors hover:border-foreground/25 hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:bg-accent"
                    href={link.href}
                    key={link.href}
                    onClick={openRecords}
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center bg-muted text-muted-foreground transition-colors group-hover:text-foreground group-focus-visible:text-foreground">
                      <link.icon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 font-heading font-semibold text-xs">
                      {link.label}
                    </span>
                    <ArrowRightIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground group-focus-visible:text-foreground"
                    />
                  </Link>
                ))}
              </nav>
            </ProductionWorkspace>
          ) : undefined
        }
        table={
          page === "purchases" ? (
            <BlockPurchaseTable
              {...workspace.tableProps}
              onDelete={removal.request}
              onEdit={workspace.openEdit}
              onNewBlock={workspace.openForm}
            />
          ) : undefined
        }
        workspace={workspace}
      />
      <DeleteRecordDialog {...removal.dialog} />
    </>
  );
}
