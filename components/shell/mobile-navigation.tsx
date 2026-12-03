"use client";

import { MenuIcon } from "lucide-react";
import { type ChangeEvent, type MouseEvent, useCallback, useRef, useState } from "react";
import { MobileModuleSheet } from "@/components/sheets/mobile-module-sheet";
import { Button } from "@/components/ui/button";
import { ERP_NAVIGATION } from "@/constants/erp-navigation";
import { MOBILE_NAVIGATION_SECTIONS } from "@/constants/mobile-navigation";
import { type WorkspaceSection, workspaceConfig } from "@/lib/shell/workspace";
import type {
  ErpHomeItem,
  ErpNavigationGroup,
  ErpNavigationItem,
  ErpNavigationSection,
} from "@/types/erp-navigation";

interface MobileNavigationProps {
  counts?: Record<WorkspaceSection, number>;
  /** Defaults to the root navigation. */
  groups?: readonly ErpNavigationGroup[];
  /** Defaults to the root navigation's home item. */
  home?: ErpHomeItem;
  items?: readonly ErpNavigationItem[];
  onNavigate: (section: ErpNavigationSection) => void;
  section: ErpNavigationSection;
}

export function MobileNavigation({
  section,
  counts,
  groups = ERP_NAVIGATION.groups,
  home = ERP_NAVIGATION.home,
  items = ERP_NAVIGATION.items,
  onNavigate,
}: MobileNavigationProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const menuTitleRef = useRef<HTMLHeadingElement>(null);
  const shortcutItems = MOBILE_NAVIGATION_SECTIONS.flatMap<ErpHomeItem | ErpNavigationItem>(
    (shortcutSection) =>
      shortcutSection === "home" ? [home] : items.filter((item) => item.section === shortcutSection)
  );
  const isMenuActive = !shortcutItems.some((item) => item.section === section);

  const openMenu = useCallback(() => {
    setSearch("");
    setIsMenuOpen(true);
  }, []);
  const handleOpenChange = useCallback((open: boolean) => {
    setIsMenuOpen(open);
  }, []);
  const handleSearch = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setSearch(event.target.value),
    []
  );
  const handleSelect = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const destination = [home, ...items].find(
        (item) => item.section === event.currentTarget.dataset.section
      );
      if (destination) {
        setIsMenuOpen(false);
        if (destination.section !== section || destination.section === "blocks") {
          onNavigate(destination.section);
        }
      }
    },
    [home, items, onNavigate, section]
  );

  return (
    <>
      <nav aria-label="Mobile ERP sections" className="erp-mobile-only erp-mobile-navigation">
        {shortcutItems.map((item) => (
          <Button
            aria-current={section === item.section ? "page" : undefined}
            data-section={item.section}
            key={item.section}
            onClick={handleSelect}
            variant="ghost"
          >
            <item.icon aria-hidden="true" data-icon="inline-start" />
            <span>{item.label}</span>
          </Button>
        ))}
        <Button
          aria-current={isMenuActive ? "page" : undefined}
          aria-expanded={isMenuOpen}
          aria-haspopup="dialog"
          aria-label={
            isMenuActive && section !== "home"
              ? `Menu, current section: ${workspaceConfig[section].label}`
              : "Menu"
          }
          onClick={openMenu}
          variant="ghost"
        >
          <MenuIcon aria-hidden="true" data-icon="inline-start" />
          <span>Menu</span>
        </Button>
      </nav>
      <MobileModuleSheet
        counts={counts}
        groups={groups}
        home={home}
        items={items}
        onOpenChange={handleOpenChange}
        onSearch={handleSearch}
        onSelect={handleSelect}
        open={isMenuOpen}
        search={search}
        section={section}
        titleRef={menuTitleRef}
      />
    </>
  );
}
