"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useCallback, useMemo } from "react";
import { RootProfileMenu } from "@/components/erp/root-profile-menu";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { ErpShell } from "@/components/shell/erp-shell";
import { FactoryFlow } from "@/components/shell/factory-flow";
import { MasterCategorySwitcher } from "@/components/shell/master-category-switcher";
import { MobileNavigation } from "@/components/shell/mobile-navigation";
import { DAYBOOK_HISTORY_PATH } from "@/constants/daybook";
import {
  BLOCK_LINKS,
  ERP_NAVIGATION,
  HOME_PATH,
  LOTS_PATH,
  MASTER_CATEGORIES,
  MASTERS_BASE_PATH,
} from "@/constants/erp-navigation";
import { useWorkspaceNavigationState } from "@/hooks/use-workspace-navigation";
import type { MasterCategory } from "@/lib/masters/master-data";
import { getNavigationHref, getSectionCounts } from "@/lib/shell/navigation";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import { useWorkspacePresentationStore } from "@/lib/stores/workspace-presentation-store";
import { useStageCounts } from "@/queries/stage-counts/use-stage-counts";
import type { ErpNavigationSection } from "@/types/erp-navigation";

/**
 * The root shell's navigation only lists integrated sections, so the untouched sections stay at
 * zero and their badges never render; the counts query fills the rest.
 */
const emptyStageCounts: Record<WorkspaceSection, number> = {
  blocks: 0,
  bookings: 0,
  daybook: 0,
  dispatches: 0,
  lots: 0,
  masters: 0,
  pieces: 0,
  processing: 0,
  receiving: 0,
  sales: 0,
  sawing: 0,
  scrap: 0,
  slabs: 0,
  trace: 0,
};

function masterCategoryFromPath(pathname: string): MasterCategory | null {
  const prefix = `${MASTERS_BASE_PATH}/`;
  if (!pathname.startsWith(prefix)) {
    return null;
  }
  const [segment] = pathname.slice(prefix.length).split("/");
  return MASTER_CATEGORIES.find((category) => category === segment) ?? null;
}

interface ErpRootShellProps {
  children: ReactNode;
}

export function ErpRootShell({ children }: ErpRootShellProps) {
  const pathname = usePathname();
  const { isPending, navigate } = useWorkspaceNavigationState();
  // Stage counts come from one `get_stage_counts` read, refreshed every minute while the tab is
  // visible and invalidated by every factory write. Badges are omitted while the counts load or
  // fail, so a counts error never blocks a page's own content.
  const userId = useSessionUserId();
  const { data: stageCountData } = useStageCounts(userId);
  const stageCounts = useMemo<Record<WorkspaceSection, number> | undefined>(
    () =>
      stageCountData ? { ...emptyStageCounts, ...getSectionCounts(stageCountData) } : undefined,
    [stageCountData]
  );
  // The active item is the longest matching root href, so `/pieces` and `/blocks/*` are
  // separate sections instead of falling back to the master pages.
  const activeItem = [...ERP_NAVIGATION.items]
    .sort((left, right) => right.href.length - left.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  // The home page is a navigation target of its own, not a workspace section.
  const section: ErpNavigationSection =
    pathname === HOME_PATH ? "home" : (activeItem?.section ?? "masters");
  const stageSections = ERP_NAVIGATION.items.map((item) => item.section);
  const masterCategory = section === "masters" ? masterCategoryFromPath(pathname) : null;
  // The sidebar and bottom navigation treat receipts as part of the block section.
  const navigationSection = section === "receiving" ? "blocks" : section;
  const view = useWorkspacePresentationStore((state) =>
    state.pathname === pathname ? state.view : "table"
  );
  const onNavigate = useCallback(
    (nextSection: ErpNavigationSection) => {
      const href = getNavigationHref(nextSection);
      if (href) {
        navigate(href);
      }
    },
    [navigate]
  );

  let headerContent: ReactNode = null;
  if (section === "masters") {
    headerContent = (
      <FactoryFlow
        masterBasePath={MASTERS_BASE_PATH}
        masterCategories={MASTER_CATEGORIES}
        masterCategory={masterCategory}
        onNavigate={onNavigate}
        section="masters"
      />
    );
  } else if (section !== "home") {
    headerContent = (
      <FactoryFlow
        blockLinks={BLOCK_LINKS}
        lotsPath={LOTS_PATH}
        onNavigate={onNavigate}
        section={section}
        sections={stageSections}
        subpage={pathname === DAYBOOK_HISTORY_PATH ? "History" : undefined}
      />
    );
  }

  let mobileHeaderContent: ReactNode;
  if (section === "blocks") {
    mobileHeaderContent = (
      <FactoryFlow blockLinks={BLOCK_LINKS} onNavigate={onNavigate} section="blocks" />
    );
  } else if (section === "masters") {
    // The master directory has no category; the shell's own "Master data" heading stays, and the
    // switcher only replaces it on a category page.
    mobileHeaderContent = masterCategory ? (
      <MasterCategorySwitcher
        basePath={MASTERS_BASE_PATH}
        categories={MASTER_CATEGORIES}
        category={masterCategory}
      />
    ) : undefined;
  }

  return (
    <div className="h-dvh min-h-0 overflow-hidden text-xs/relaxed">
      <ErpShell
        counts={stageCounts}
        headerContent={headerContent}
        masterCategory={masterCategory}
        mobileHeaderContent={mobileHeaderContent}
        mobileNavigation={
          <MobileNavigation
            counts={stageCounts}
            groups={ERP_NAVIGATION.groups}
            home={ERP_NAVIGATION.home}
            items={ERP_NAVIGATION.items}
            onNavigate={onNavigate}
            section={navigationSection}
          />
        }
        navigation={ERP_NAVIGATION}
        navigationPending={isPending}
        onNavigate={onNavigate}
        profileMenu={<RootProfileMenu />}
        section={section}
        view={view}
      >
        {children}
      </ErpShell>
    </div>
  );
}
