"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type FormEvent, useId } from "react";
import { PageJumpForm } from "@/components/forms/page-jump-form";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_SIZE_OPTIONS, type PageSize } from "@/lib/factory/data";
import { pluralize } from "@/utils/pluralize";

interface PageNavigationProps {
  onNextPage: () => void;
  onPreviousPage: () => void;
  page: number;
  pages: number;
}

interface TablePaginationProps extends PageNavigationProps {
  loading?: boolean;
  onJumpToPage: (event: FormEvent<HTMLFormElement>) => void;
  onPageSizeChange: (pageSize: PageSize | null) => void;
  pageJumpKey: string;
  pageSize: PageSize;
  recordCount: number;
  start: number;
  visibleCount: number;
}

const pageSizeItems = PAGE_SIZE_OPTIONS.map((value) => ({ label: String(value), value }));

export function TablePagination({
  loading = false,
  page,
  pages,
  pageSize,
  recordCount,
  start,
  visibleCount,
  pageJumpKey,
  onPageSizeChange,
  onPreviousPage,
  onNextPage,
  onJumpToPage,
}: TablePaginationProps) {
  const pageSizeId = useId();
  return (
    <>
      <Separator className="shrink-0" />
      <div className="erp-table-pagination flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-3">
        {loading ? (
          <Skeleton aria-hidden="true" className="h-3 w-36" />
        ) : (
          <p aria-live="polite" className="text-muted-foreground text-xs">
            {recordCount === 0
              ? "0 records"
              : `${start + 1}–${start + visibleCount} of ${pluralize(recordCount, "record")}`}
          </p>
        )}
        <div className="flex max-w-full flex-wrap items-center justify-end gap-4">
          <FieldGroup className="w-auto" style={{ containerType: "normal" }}>
            <Field className="w-auto *:data-[slot=field-label]:flex-none" orientation="horizontal">
              <FieldLabel htmlFor={pageSizeId}>Rows per page</FieldLabel>
              <Select
                disabled={loading}
                items={pageSizeItems}
                onValueChange={onPageSizeChange}
                value={pageSize}
              >
                <SelectTrigger aria-label="Rows per page" className="w-20" id={pageSizeId}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end" alignItemWithTrigger={false} side="top">
                  <SelectGroup>
                    {pageSizeItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
          <Pagination className="mx-0 w-auto max-w-full">
            <PaginationContent className="flex-wrap justify-end gap-2 *:shrink-0">
              <PaginationItem>
                <Button
                  aria-label="Previous page"
                  disabled={loading || page <= 1}
                  onClick={onPreviousPage}
                  size="icon"
                  variant="outline"
                >
                  <ChevronLeftIcon />
                </Button>
              </PaginationItem>
              <PaginationItem>
                {loading ? (
                  <Skeleton aria-hidden="true" className="h-9 w-48" />
                ) : (
                  <PageJumpForm
                    key={`${pageJumpKey}:${pageSize}:${page}:${pages}`}
                    onSubmit={onJumpToPage}
                    page={page}
                    totalPages={pages}
                  />
                )}
              </PaginationItem>
              <PaginationItem>
                <Button
                  aria-label="Next page"
                  disabled={loading || page >= pages}
                  onClick={onNextPage}
                  size="icon"
                  variant="outline"
                >
                  <ChevronRightIcon />
                </Button>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>
    </>
  );
}

export function MobileTablePagination({
  page,
  pages,
  onPreviousPage,
  onNextPage,
}: PageNavigationProps) {
  if (pages <= 1) {
    return null;
  }
  return (
    <Pagination aria-label="Mobile record pages" className="erp-mobile-pagination">
      <PaginationContent>
        <PaginationItem>
          <Button
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={onPreviousPage}
            variant="outline"
          >
            <ChevronLeftIcon data-icon="inline-start" />
            Previous
          </Button>
        </PaginationItem>
        <PaginationItem>
          <span aria-live="polite">
            {page} / {pages}
          </span>
        </PaginationItem>
        <PaginationItem>
          <Button
            aria-label="Next page"
            disabled={page >= pages}
            onClick={onNextPage}
            variant="outline"
          >
            Next
            <ChevronRightIcon data-icon="inline-end" />
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
