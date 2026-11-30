"use client";

import { ArrowRightIcon, CheckIcon, ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MouseEvent, useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BLOCK_LINKS } from "@/constants/erp-navigation";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";

export function BlockNavigation({
  links = BLOCK_LINKS,
}: {
  links?: readonly { href: string; label: string }[];
}) {
  const pathname = usePathname();
  const navigate = useWorkspaceNavigation();
  const [open, setOpen] = useState(false);
  const [overview, ...pages] = links;
  const currentPage = pages.find((page) => page.href === pathname);
  const handleNavigate = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      setOpen(false);
      navigate(event.currentTarget.pathname);
    },
    [navigate]
  );

  return (
    <nav aria-label="Blocks breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center">
        <li className="flex shrink-0 items-center">
          <Link
            aria-current={currentPage ? undefined : "page"}
            className="flex min-h-11 items-center gap-2 px-2 py-1.5 text-xs transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring md:min-h-0"
            href={overview.href}
            onClick={handleNavigate}
          >
            {overview.label}
          </Link>
        </li>
        {currentPage ? (
          <>
            <li className="flex items-center">
              <ArrowRightIcon
                aria-hidden="true"
                className="mx-2 size-3 shrink-0 text-muted-foreground"
              />
            </li>
            <li className="flex min-w-0 items-center">
              <DropdownMenu onOpenChange={setOpen} open={open}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      aria-label={`Switch block page, current page: ${currentPage.label}`}
                      className="max-w-full focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                      variant="ghost"
                    />
                  }
                >
                  <span className="truncate">{currentPage.label}</span>
                  <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="erp-section-switcher-menu w-56 max-w-[calc(100vw-32px)]"
                >
                  <DropdownMenuGroup aria-label="Block pages">
                    {pages.map((page) => (
                      <DropdownMenuItem
                        key={page.href}
                        render={
                          <Link
                            aria-current={page.href === pathname ? "page" : undefined}
                            href={page.href}
                            onClick={handleNavigate}
                          />
                        }
                      >
                        <span className="min-w-0 flex-1 truncate">{page.label}</span>
                        <span className="flex w-4 shrink-0 items-center justify-center">
                          {page.href === pathname ? <CheckIcon aria-hidden="true" /> : null}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          </>
        ) : null}
      </ol>
    </nav>
  );
}
