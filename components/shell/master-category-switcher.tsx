"use client";

import { CheckIcon, ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MASTERS_BASE_PATH } from "@/constants/erp-navigation";
import { type MasterCategory, masterCategories, masterConfig } from "@/lib/masters/master-data";

export function MasterCategorySwitcher({
  category,
  basePath = MASTERS_BASE_PATH,
  categories = masterCategories,
}: {
  basePath?: string;
  categories?: readonly MasterCategory[];
  category: MasterCategory;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`Switch master category, current category: ${masterConfig[category].label}`}
            className="max-w-full focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            variant="ghost"
          />
        }
      >
        <span className="truncate">{masterConfig[category].label}</span>
        <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="erp-section-switcher-menu w-56 max-w-[calc(100vw-32px)]"
      >
        <DropdownMenuGroup aria-label="Master categories">
          {categories.map((item) => (
            <DropdownMenuItem
              key={item}
              render={
                <Link
                  aria-current={item === category ? "page" : undefined}
                  href={`${basePath}/${item}`}
                />
              }
            >
              <span className="min-w-0 flex-1 truncate">{masterConfig[item].label}</span>
              <span className="flex w-4 shrink-0 items-center justify-center">
                {item === category ? <CheckIcon aria-hidden="true" /> : null}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
