"use client";

import { PlusIcon, RecycleIcon } from "lucide-react";
import { useRole } from "@/components/providers/role-provider";
import { LoadingAction } from "@/components/shared/loading-action";
import { FormDraftWorkspaceNotice } from "@/components/shell/form-draft-workspace";
import { PendingStageBadge } from "@/components/shell/pending-stage-badge";
import { InventoryTable } from "@/components/tables/inventory-table";
import { Skeleton } from "@/components/ui/skeleton";
import { InventoryOverview } from "@/components/workspaces/lots/inventory-overview";
import { InventoryUnquotedLots } from "@/components/workspaces/lots/inventory-unquoted-lots";
import type { FactoryRecord } from "@/lib/factory/data";
import { canCreateRecord, getSectionActionLabel } from "@/lib/shell/access";
import type { RecordTableInput } from "@/types/record-table";

interface InventoryWorkspaceProps extends Omit<RecordTableInput, "section"> {
  /** True while the page's first read (the stage counts behind the badge) is still loading. */
  loading?: boolean;
  onDelete?: (record: FactoryRecord) => void;
  onOrganise: (blockCode: string) => void;
  onSetQuotedPrice: (record: FactoryRecord) => void;
}

export function InventoryWorkspace({
  loading = false,
  onOrganise,
  onSetQuotedPrice,
  ...props
}: InventoryWorkspaceProps) {
  const { role } = useRole();
  const canCreate = canCreateRecord(role, "lots");
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <div className="erp-records-heading flex flex-wrap items-start justify-between gap-4">
        <div className="sr-only flex items-center gap-3 md:not-sr-only">
          <h1 className="font-heading font-semibold text-3xl tracking-tight">Inventory</h1>
          <div className="erp-desktop-only">
            {loading ? (
              <Skeleton aria-hidden="true" className="h-5 w-7" />
            ) : (
              <PendingStageBadge count={props.pendingCount} section="lots" />
            )}
          </div>
        </div>
        {canCreate === true && (
          <div className="erp-record-actions flex flex-wrap gap-2">
            <LoadingAction
              aria-label={getSectionActionLabel(role, "lots")}
              className="erp-new-record-action md:order-last"
              data-section="lots"
              loading={loading}
              onClick={props.onNewBlock}
            >
              <PlusIcon data-icon="inline-start" />
              <span className="erp-new-record-label">{getSectionActionLabel(role, "lots")}</span>
            </LoadingAction>
            {props.onScrap !== undefined && (
              <LoadingAction
                className="erp-secondary-record-action"
                loading={loading}
                onClick={props.onScrap}
                variant="outline"
              >
                <RecycleIcon data-icon="inline-start" />
                Record scrap
              </LoadingAction>
            )}
          </div>
        )}
      </div>
      <FormDraftWorkspaceNotice />
      <InventoryOverview canCreate={canCreate} loading={loading} onOrganise={onOrganise} />
      {role === "admin" && <InventoryUnquotedLots loading={loading} onEdit={onSetQuotedPrice} />}
      <div className="erp-embedded-records min-w-0">
        <InventoryTable {...props} embedded />
      </div>
    </div>
  );
}
