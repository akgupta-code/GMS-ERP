"use client";

import { SearchIcon } from "lucide-react";
import { type MouseEvent, useId } from "react";
import { useRole } from "@/components/providers/role-provider";
import { PendingStageBadge } from "@/components/shell/pending-stage-badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ERP_NAVIGATION } from "@/constants/erp-navigation";
import { filterNavigationItems } from "@/lib/shell/navigation";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import type {
  ErpHomeItem,
  ErpNavigationGroup,
  ErpNavigationItem,
  ErpNavigationSection,
} from "@/types/erp-navigation";

interface MobileModuleMenuProps {
  counts?: Record<WorkspaceSection, number>;
  /** Defaults to the root navigation. */
  groups?: readonly ErpNavigationGroup[];
  /** Defaults to the root navigation's home item. */
  home?: ErpHomeItem;
  items?: readonly ErpNavigationItem[];
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  scope: string | "all";
  search: string;
  section: ErpNavigationSection;
}

export function MobileModuleMenu({
  counts,
  groups = ERP_NAVIGATION.groups,
  home = ERP_NAVIGATION.home,
  items = ERP_NAVIGATION.items,
  section,
  scope,
  search,
  onSelect,
}: MobileModuleMenuProps) {
  const { role } = useRole();
  const headingId = useId();
  const adminGroups = new Set(groups.filter((group) => group.adminOnly).map((group) => group.id));
  const visibleItems = filterNavigationItems(search, scope, items).filter(
    (item) => !adminGroups.has(item.group) || role === "admin"
  );
  const showHome =
    scope === "all" && home.label.toLowerCase().includes(search.trim().toLowerCase());

  if (!showHome && visibleItems.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchIcon />
          </EmptyMedia>
          <EmptyTitle>No matching sections</EmptyTitle>
          <EmptyDescription>Try a section name like slabs or sawing.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <nav aria-label="Workspace destinations" className="erp-module-menu">
      {showHome ? (
        <section className="erp-module-group">
          <ul>
            <li>
              <Button
                aria-current={section === home.section ? "page" : undefined}
                aria-label={`Open ${home.label.toLowerCase()}`}
                className="erp-module-link"
                data-section={home.section}
                onClick={onSelect}
                variant="ghost"
              >
                <span aria-hidden="true" className="erp-module-icon">
                  <home.icon />
                </span>
                <span className="erp-module-copy">
                  <span className="erp-module-label">{home.label}</span>
                </span>
              </Button>
            </li>
          </ul>
        </section>
      ) : null}
      {groups.map((group) => {
        const groupItems = visibleItems.filter((item) => item.group === group.id);
        if (groupItems.length === 0) {
          return null;
        }
        return (
          <section
            aria-label={scope === "all" ? undefined : group.label}
            aria-labelledby={scope === "all" ? `${headingId}-${group.id}` : undefined}
            className="erp-module-group"
            key={group.id}
          >
            {scope === "all" && (
              <h3 className="erp-module-group-heading" id={`${headingId}-${group.id}`}>
                {group.label}
              </h3>
            )}
            <ul>
              {groupItems.map((item) => {
                const active = section === item.section;
                return (
                  <li key={item.section}>
                    <Button
                      aria-current={active ? "page" : undefined}
                      aria-label={`Open ${item.label.toLowerCase()}`}
                      className="erp-module-link"
                      data-section={item.section}
                      onClick={onSelect}
                      variant="ghost"
                    >
                      <span aria-hidden="true" className="erp-module-icon">
                        <item.icon />
                      </span>
                      <span className="erp-module-copy">
                        <span className="erp-module-label">{item.label}</span>
                      </span>
                      <span className="erp-module-count">
                        <PendingStageBadge
                          count={counts?.[item.section] ?? 0}
                          section={item.section}
                        />
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}
