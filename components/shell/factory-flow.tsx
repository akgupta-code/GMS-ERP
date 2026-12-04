"use client";

import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { type MouseEvent, useCallback, useMemo } from "react";
import { BlockNavigation } from "@/components/shell/block-navigation";
import { MasterCategorySwitcher } from "@/components/shell/master-category-switcher";
import { DAYBOOK_PATH } from "@/constants/daybook";
import { LOTS_PATH, MASTERS_BASE_PATH } from "@/constants/erp-navigation";
import { SALES_WORKFLOW_SECTIONS } from "@/constants/sale-bookings";
import { factoryStages } from "@/lib/factory/factory-operations";
import type { MasterCategory } from "@/lib/masters/master-data";
import { getNavigationGroup, navigationGroups } from "@/lib/shell/navigation";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import { workspaceConfig } from "@/lib/shell/workspace";
import { cn } from "@/lib/utils";

export function FactoryFlow({
  section,
  masterCategory,
  onNavigate,
  blockLinks,
  masterBasePath = MASTERS_BASE_PATH,
  masterCategories,
  lotsPath = LOTS_PATH,
  sections,
  subpage,
}: {
  section: WorkspaceSection;
  blockLinks?: readonly { href: string; label: string }[];
  masterCategory?: MasterCategory | null;
  masterBasePath?: string;
  masterCategories?: readonly MasterCategory[];
  /** Route the scrap breadcrumb's Inventory step; defaults to `/lots`. */
  lotsPath?: string;
  onNavigate: (section: WorkspaceSection) => void;
  /** Restrict the stage strip to these sections. */
  sections?: readonly WorkspaceSection[];
  /** The page inside the section, as the last breadcrumb step; the day book's History. */
  subpage?: string;
}) {
  const group = getNavigationGroup(section);
  const groupLabel = navigationGroups.find((item) => item.id === group)?.label;
  const stages = useMemo(() => {
    const all =
      group === "sales"
        ? SALES_WORKFLOW_SECTIONS.map((target) => ({
            label: workspaceConfig[target].label,
            section: target,
          }))
        : factoryStages
            .filter((stage) => getNavigationGroup(stage.section) === group)
            .map(({ label, section: target }) => ({ label, section: target }));
    return sections ? all.filter((stage) => sections.includes(stage.section)) : all;
  }, [group, sections]);
  const handleNavigate = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const stage = stages.find((item) => item.section === event.currentTarget.dataset.section);
      if (stage) {
        onNavigate(stage.section);
      }
    },
    [onNavigate, stages]
  );
  if (section === "blocks" || section === "receiving")
    return <BlockNavigation links={blockLinks} />;
  if (section === "masters") {
    return (
      <nav aria-label="Master data breadcrumb" className="min-w-0">
        <ol className="flex min-w-0 items-center">
          <li className="flex items-center">
            <Link
              className="flex items-center gap-2 px-2 py-1.5 text-xs transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
              href={masterBasePath}
            >
              <span>Master Data</span>
            </Link>
          </li>
          {masterCategory ? (
            <>
              <li className="flex items-center">
                <ArrowRightIcon
                  aria-hidden="true"
                  className="mx-2 size-3 shrink-0 text-muted-foreground"
                />
              </li>
              <li className="flex min-w-0 items-center">
                <MasterCategorySwitcher
                  basePath={masterBasePath}
                  categories={masterCategories}
                  category={masterCategory}
                />
              </li>
            </>
          ) : null}
        </ol>
      </nav>
    );
  }
  if (section === "daybook") {
    return (
      <nav aria-label="Day book breadcrumb" className="flex items-center gap-2 text-xs">
        {subpage === undefined ? (
          <span aria-current="page">Day book</span>
        ) : (
          <>
            <Link
              className="focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
              href={DAYBOOK_PATH}
            >
              Day book
            </Link>
            <ArrowRightIcon aria-hidden="true" className="size-3 shrink-0" />
            <span aria-current="page">{subpage}</span>
          </>
        )}
      </nav>
    );
  }
  if (section === "scrap") {
    return (
      <nav aria-label="Inventory breadcrumb" className="flex items-center gap-2 text-xs">
        <Link
          className="focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          href={lotsPath}
        >
          Inventory
        </Link>
        <ArrowRightIcon aria-hidden="true" className="size-3 shrink-0" />
        <span aria-current="page">Scrap Inventory</span>
      </nav>
    );
  }
  // Trace is a cross-cutting view, not a stage in the production strip.
  if (section === "trace") {
    return null;
  }
  // A group with no integrated stage has nothing to show; omit the empty strip.
  if (stages.length === 0) {
    return null;
  }
  return (
    <nav aria-label={`${groupLabel} workflow`} className="erp-factory-flow min-w-0 overflow-x-auto">
      <ol className="flex min-w-max items-center">
        {stages.map((stage, index) => (
          <li className="flex items-center" key={stage.section}>
            {index > 0 && (
              <ArrowRightIcon
                aria-hidden="true"
                className="mx-2 size-3 shrink-0 text-muted-foreground"
              />
            )}
            <button
              aria-current={section === stage.section ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 px-2 py-1.5 text-xs transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                section === stage.section && "bg-secondary font-semibold"
              )}
              data-section={stage.section}
              onClick={handleNavigate}
              type="button"
            >
              <span>{stage.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
