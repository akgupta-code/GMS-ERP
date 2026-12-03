"use client";

import Link from "next/link";
import { type ReactNode, useCallback } from "react";
import { RootProfileMenu } from "@/components/erp/root-profile-menu";
import { ErpShell } from "@/components/shell/erp-shell";
import { BLOCKS_BASE_PATH, ERP_NAVIGATION } from "@/constants/erp-navigation";
import { useWorkspaceNavigationState } from "@/hooks/use-workspace-navigation";
import { getNavigationHref } from "@/lib/shell/navigation";
import type { ErpNavigationSection } from "@/types/erp-navigation";

interface WorkspaceFrameProps {
  children: ReactNode;
}

/**
 * Shell for the settings pages: the root sidebar and profile menu with no section active.
 * It shows no record counts, so the settings pages never read the factory records.
 */
export function WorkspaceFrame({ children }: WorkspaceFrameProps) {
  const { isPending, navigate } = useWorkspaceNavigationState();
  const onNavigate = useCallback(
    (section: ErpNavigationSection) => {
      const href = getNavigationHref(section);
      if (href) navigate(href);
    },
    [navigate]
  );

  return (
    <div className="h-dvh min-h-0 overflow-hidden text-xs/relaxed">
      <ErpShell
        headerContent={
          <nav aria-label="Settings breadcrumb" className="px-2 text-xs">
            Settings
          </nav>
        }
        mobileHeaderContent={
          <div className="flex items-center gap-3">
            <Link
              className="erp-settings-breadcrumb text-muted-foreground text-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
              href={BLOCKS_BASE_PATH}
            >
              Workspace
            </Link>
            <span aria-current="page" className="font-medium text-sm">
              Settings
            </span>
          </div>
        }
        navigation={ERP_NAVIGATION}
        navigationPending={isPending}
        onNavigate={onNavigate}
        profileMenu={<RootProfileMenu />}
      >
        {children}
      </ErpShell>
    </div>
  );
}
