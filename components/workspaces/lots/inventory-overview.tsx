"use client";

import { ChevronRightIcon } from "lucide-react";
import { type MouseEvent, type ReactNode, useCallback } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal } from "@/lib/factory/factory-operations";
import { useInventoryOverview } from "@/queries/inventory-overview/use-inventory-overview";
import { errorMessage } from "@/utils/error-message";
import { pluralize } from "@/utils/pluralize";

interface InventoryOverviewProps {
  canCreate: boolean;
  /** True while the records behind the cards are still loading. */
  loading?: boolean;
  onOrganise: (blockCode: string) => void;
}

const PLACEHOLDER_CARDS = [0, 1, 2] as const;

export function InventoryOverview({
  canCreate,
  loading = false,
  onOrganise,
}: InventoryOverviewProps) {
  const userId = useSessionUserId();
  const overview = useInventoryOverview(userId);
  const { refetch } = overview;
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const blocks = overview.data?.pending ?? [];
  const pending = loading || overview.isPending;
  const organise = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const blockCode = event.currentTarget.dataset.block;
      if (blockCode) onOrganise(blockCode);
    },
    [onOrganise]
  );

  if (overview.error) {
    return (
      <section aria-labelledby="inventory-pending-heading" className="flex min-w-0 flex-col gap-4">
        <h2 className="font-heading font-semibold text-lg" id="inventory-pending-heading">
          To organise
        </h2>
        <DataAreaError
          message={errorMessage(overview.error, "The inventory overview could not be loaded.")}
          onRetry={retry}
        />
      </section>
    );
  }

  let content: ReactNode;
  if (pending) {
    content = (
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {PLACEHOLDER_CARDS.map((card) => (
          <li className="flex min-h-20 flex-col gap-2 border bg-card px-4 py-4" key={card}>
            <Skeleton aria-hidden="true" className="h-4 w-24" />
            <Skeleton aria-hidden="true" className="h-3 w-36" />
          </li>
        ))}
      </ul>
    );
  } else if (blocks.length > 0) {
    content = (
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {blocks.map((block) => (
          <li className="min-w-0 border bg-card" key={block.blockCode}>
            <Button
              aria-label={`Organise ${formatFactoryCode(block.blockCode)} into a lot · ${pluralize(block.slabCount, "slab")} · ${decimal(Number(block.area))} sq. ft.`}
              className="h-full min-h-20 w-full justify-between gap-4 whitespace-normal px-4 py-4 text-left focus-visible:ring-inset has-data-[icon=inline-end]:pr-4"
              data-block={block.blockCode}
              disabled={!canCreate}
              onClick={organise}
              type="button"
              variant="ghost"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="wrap-break-word font-semibold text-sm">
                  {formatFactoryCode(block.blockCode)}
                </span>
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-normal text-muted-foreground tabular-nums">
                  <span>{pluralize(block.slabCount, "slab")}</span>
                  <span aria-hidden="true">·</span>
                  <span>{decimal(Number(block.area))} sq. ft.</span>
                </span>
              </span>
              {canCreate === true && (
                <ChevronRightIcon
                  aria-hidden="true"
                  className="text-muted-foreground"
                  data-icon="inline-end"
                />
              )}
            </Button>
          </li>
        ))}
      </ul>
    );
  } else {
    content = (
      <Empty className="border bg-card">
        <EmptyHeader>
          <EmptyTitle>No slabs waiting</EmptyTitle>
          <EmptyDescription>
            Polished slabs will appear here until they are added to a lot.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section aria-labelledby="inventory-pending-heading" className="flex min-w-0 flex-col gap-4">
      <h2 className="font-heading font-semibold text-lg" id="inventory-pending-heading">
        To organise
      </h2>
      {content}
    </section>
  );
}
