"use client";

import { BoxIcon, LoaderCircleIcon, PanelLeftIcon } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, type MouseEvent, type ReactNode, useCallback } from "react";
import { useRole } from "@/components/providers/role-provider";
import { BlockNavigation } from "@/components/shell/block-navigation";
import { MasterCategorySwitcher } from "@/components/shell/master-category-switcher";
import { PendingStageBadge } from "@/components/shell/pending-stage-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { ERP_NAVIGATION } from "@/constants/erp-navigation";
import { useMobileBackNavigation } from "@/hooks/use-mobile-back-navigation";
import { useSidebarAutoCollapse } from "@/hooks/use-sidebar-auto-collapse";
import type { RecordView } from "@/lib/factory/data";
import type { MasterCategory } from "@/lib/masters/master-data";
import { getNavigationCountLabel, getNavigationCountUnit } from "@/lib/shell/navigation";
import { type WorkspaceSection, workspaceConfig } from "@/lib/shell/workspace";
import type { ErpNavigation, ErpNavigationSection } from "@/types/erp-navigation";

interface ErpShellProps {
  children: ReactNode;
  counts?: Record<WorkspaceSection, number>;
  headerContent: ReactNode;
  masterCategory?: MasterCategory | null;
  mobileHeaderContent?: ReactNode;
  mobileNavigation?: ReactNode;
  navigation: ErpNavigation;
  navigationPending: boolean;
  onNavigate: (section: ErpNavigationSection) => void;
  profileMenu: ReactNode;
  section?: ErpNavigationSection;
  view?: RecordView;
}

function ErpSidebar({
  section,
  counts,
  navigation,
  onNavigate,
}: Pick<ErpShellProps, "section" | "counts" | "navigation"> & {
  onNavigate: (section: ErpNavigationSection) => void;
}) {
  const { role } = useRole();
  const { openMobile, setOpenMobile, state, toggleSidebar } = useSidebar();
  const closeOnBack = useCallback(() => setOpenMobile(false), [setOpenMobile]);
  useMobileBackNavigation(openMobile, closeOnBack);

  const handleNavigate = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      const target = navigation.items.find(
        (item) => item.section === event.currentTarget.dataset.section
      );
      if (target) {
        onNavigate(target.section);
        setOpenMobile(false);
      }
    },
    [navigation.items, onNavigate, setOpenMobile]
  );

  return (
    <Sidebar className="absolute h-full" collapsible="icon">
      <SidebarHeader className="h-14 shrink-0 border-b p-0">
        <button
          aria-expanded={state === "expanded"}
          aria-label={state === "expanded" ? "Collapse sidebar" : "Expand sidebar"}
          className="flex h-full w-full min-w-0 items-center gap-2 overflow-hidden px-4 text-left transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset"
          onClick={toggleSidebar}
          title={state === "expanded" ? "Collapse sidebar" : "Expand sidebar"}
          type="button"
        >
          <BoxIcon
            aria-hidden="true"
            className="size-4 shrink-0 group-data-[collapsible=icon]:hidden"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 group-data-[collapsible=icon]:hidden">
            <span className="truncate font-heading font-semibold text-sm">Granite</span>
            <span className="truncate text-muted-foreground text-xs">ERP workspace</span>
          </div>
          <PanelLeftIcon aria-hidden="true" className="size-4 shrink-0" />
        </button>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="ERP sections">
          {navigation.groups
            .filter((group) => !group.adminOnly || role === "admin")
            .map((group) => (
              <SidebarGroup key={group.id}>
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {navigation.items
                      .filter((item) => item.group === group.id)
                      .map((item) => {
                        const count = counts?.[item.section] ?? 0;
                        return (
                          <SidebarMenuItem key={item.section}>
                            <SidebarMenuButton
                              aria-current={
                                section !== undefined && section === item.section
                                  ? "page"
                                  : undefined
                              }
                              aria-label={item.label}
                              className="pr-8"
                              data-section={item.section}
                              isActive={section !== undefined && section === item.section}
                              onClick={handleNavigate}
                              render={<Link href={item.href} />}
                              tooltip={item.label}
                            >
                              <span className="flex w-4 shrink-0 items-center justify-center">
                                <item.icon />
                              </span>
                              <span className="group-data-[collapsible=icon]:hidden">
                                {item.label}
                              </span>
                            </SidebarMenuButton>
                            {count > 0 && (
                              <SidebarMenuBadge
                                aria-label={getNavigationCountLabel(item.section, count)}
                                title={getNavigationCountLabel(item.section, count)}
                              >
                                {count}
                                <span className="sr-only">{` ${getNavigationCountUnit(item.section, count)}`}</span>
                              </SidebarMenuBadge>
                            )}
                          </SidebarMenuItem>
                        );
                      })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}

function defaultMobileHeading({
  section,
  masterCategory,
  view,
  counts,
}: {
  counts?: Record<WorkspaceSection, number>;
  masterCategory?: MasterCategory | null;
  section?: ErpNavigationSection;
  view?: RecordView;
}): ReactNode {
  if (!section) {
    return null;
  }
  if (section === "home") {
    return (
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate font-medium text-sm">{ERP_NAVIGATION.home.label}</span>
      </div>
    );
  }
  if (section === "blocks" || section === "receiving") {
    return <BlockNavigation />;
  }
  if (section === "masters" && masterCategory) {
    return <MasterCategorySwitcher category={masterCategory} />;
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="truncate font-medium text-sm">{workspaceConfig[section].label}</span>
      {view === "table" && section !== "masters" && section !== "scrap" && (
        <div className="shrink-0">
          <PendingStageBadge count={counts?.[section] ?? 0} section={section} />
        </div>
      )}
    </div>
  );
}

export function ErpShell({
  section,
  view,
  children,
  onNavigate,
  counts,
  headerContent,
  masterCategory,
  mobileHeaderContent,
  mobileNavigation,
  navigation,
  navigationPending,
  profileMenu,
}: ErpShellProps) {
  const { role } = useRole();
  const { open, setOpen } = useSidebarAutoCollapse();
  const navigationSection = section === "receiving" ? "blocks" : section;
  const mobileHeading =
    mobileHeaderContent === undefined
      ? defaultMobileHeading({ counts, masterCategory, section, view })
      : mobileHeaderContent;

  return (
    <SidebarProvider
      className="erp-shell relative isolate h-full min-h-0"
      data-preview-role={role}
      onOpenChange={setOpen}
      open={open}
      style={{ "--sidebar-width": "14rem" } as CSSProperties}
    >
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-card focus:px-3 focus:py-2 focus:text-card-foreground focus:text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        href="#main-content"
      >
        Skip to content
      </a>
      <ErpSidebar
        counts={counts}
        navigation={navigation}
        onNavigate={onNavigate}
        section={navigationSection}
      />
      <SidebarInset className="min-h-0 min-w-0 overflow-hidden" id="main-content" tabIndex={-1}>
        <header className="erp-workspace-header flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-5 sm:px-6">
          <div className="erp-desktop-only min-w-0 flex-1">{headerContent}</div>
          <div className="erp-mobile-only min-w-0 flex-1">{mobileHeading}</div>
          <div className="ml-auto flex shrink-0 items-center gap-3">
            {navigationPending ? (
              <span aria-label="Loading page" role="status">
                <LoaderCircleIcon aria-hidden="true" className="size-4 motion-safe:animate-spin" />
              </span>
            ) : null}
            <ThemeToggle />
            {profileMenu}
          </div>
        </header>
        {children}
        {view === "table" && mobileNavigation}
      </SidebarInset>
    </SidebarProvider>
  );
}
