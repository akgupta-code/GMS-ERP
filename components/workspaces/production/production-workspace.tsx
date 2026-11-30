"use client";

import { PlusIcon, RecycleIcon, TruckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useRole } from "@/components/providers/role-provider";
import { LoadingAction } from "@/components/shared/loading-action";
import { FormDraftWorkspaceNotice } from "@/components/shell/form-draft-workspace";
import { PendingStageBadge } from "@/components/shell/pending-stage-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { sectionConfig } from "@/lib/factory/data";
import { canCreateRecord, getSectionActionLabel } from "@/lib/shell/access";
import type { ProductionSection } from "@/types/production-reports";

interface ProductionWorkspaceProps {
  children: ReactNode;
  /** True while the records the actions and badge read are still loading. */
  loading?: boolean;
  onNewBlock: () => void;
  onReceive?: () => void;
  onScrap?: () => void;
  overview?: ReactNode;
  pendingCount: number;
  section: ProductionSection;
}

export function ProductionWorkspace({
  children,
  loading = false,
  onNewBlock,
  onReceive,
  onScrap,
  overview,
  pendingCount,
  section,
}: ProductionWorkspaceProps) {
  const { role } = useRole();
  const canCreate = canCreateRecord(role, section);
  return (
    <div className="erp-production-workspace flex min-w-0 flex-col gap-8">
      <div className="erp-records-heading flex flex-wrap items-start justify-between gap-4">
        <div className="sr-only flex items-center gap-3 md:not-sr-only">
          <h1 className="font-heading font-semibold text-3xl tracking-tight">
            {section === "blocks" ? "Blocks" : sectionConfig[section].label}
          </h1>
          <div className="erp-desktop-only">
            {loading ? (
              <Skeleton aria-hidden="true" className="h-5 w-7" />
            ) : (
              <PendingStageBadge count={pendingCount} section={section} />
            )}
          </div>
        </div>
        <div className="erp-record-actions flex flex-wrap gap-2">
          {canCreate && (
            <LoadingAction
              aria-label={getSectionActionLabel(role, section)}
              className="erp-new-record-action md:order-last"
              loading={loading}
              onClick={onNewBlock}
            >
              <PlusIcon data-icon="inline-start" />
              <span className="erp-new-record-label">{getSectionActionLabel(role, section)}</span>
            </LoadingAction>
          )}
          {section === "blocks" && (
            <LoadingAction
              className="erp-secondary-record-action"
              loading={loading}
              onClick={onReceive}
              variant="outline"
            >
              <TruckIcon data-icon="inline-start" />
              Receive blocks
            </LoadingAction>
          )}
          {section === "processing" && onScrap && canCreate && (
            <LoadingAction
              className="erp-secondary-record-action"
              loading={loading}
              onClick={onScrap}
              variant="outline"
            >
              <RecycleIcon data-icon="inline-start" />
              Record scrap
            </LoadingAction>
          )}
        </div>
      </div>
      <FormDraftWorkspaceNotice />
      {overview}
      <div className="erp-embedded-records min-w-0">{children}</div>
    </div>
  );
}
