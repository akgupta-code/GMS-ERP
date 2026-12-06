"use client";

import { SearchIcon } from "lucide-react";
import type { ChangeEvent, MouseEvent, RefObject } from "react";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { MobileModuleMenu } from "@/components/shell/mobile-module-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import type {
  ErpHomeItem,
  ErpNavigationGroup,
  ErpNavigationItem,
  ErpNavigationSection,
} from "@/types/erp-navigation";

interface MobileModuleSheetProps {
  counts?: Record<WorkspaceSection, number>;
  groups?: readonly ErpNavigationGroup[];
  home?: ErpHomeItem;
  items?: readonly ErpNavigationItem[];
  onOpenChange: (open: boolean) => void;
  onSearch: (event: ChangeEvent<HTMLInputElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  open: boolean;
  search: string;
  section: ErpNavigationSection;
  titleRef: RefObject<HTMLHeadingElement | null>;
}

export function MobileModuleSheet({
  counts,
  groups,
  home,
  items,
  onOpenChange,
  onSearch,
  onSelect,
  open,
  search,
  section,
  titleRef,
}: MobileModuleSheetProps) {
  return (
    <BackDismissibleSheet onOpenChange={onOpenChange} open={open}>
      <BackDismissibleSheetContent
        className="erp-mobile-overlay erp-module-sheet"
        initialFocus={titleRef}
        side="bottom"
      >
        <SheetHeader className="shrink-0">
          <SheetTitle ref={titleRef} tabIndex={-1}>
            All sections
          </SheetTitle>
        </SheetHeader>
        <div className="erp-module-scroll">
          <MobileModuleMenu
            counts={counts}
            groups={groups}
            home={home}
            items={items}
            onSelect={onSelect}
            scope="all"
            search={search}
            section={section}
          />
        </div>
        <SheetFooter className="erp-module-search border-t">
          <InputGroup>
            <InputGroupInput
              aria-label="Search sections"
              onChange={onSearch}
              placeholder="Find a section…"
              value={search}
            />
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
          </InputGroup>
        </SheetFooter>
      </BackDismissibleSheetContent>
    </BackDismissibleSheet>
  );
}
