"use client";

import { ChevronRightIcon } from "lucide-react";
import { type MouseEvent, type ReactNode, useCallback } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal } from "@/lib/factory/factory-operations";
import { useInventoryOverview } from "@/queries/inventory-overview/use-inventory-overview";
import type { InventoryOverviewUnquotedLot } from "@/types/inventory-overview";
import { errorMessage } from "@/utils/error-message";
import { pluralize } from "@/utils/pluralize";

interface InventoryUnquotedLotsProps {
  /** True while the lots behind the cards are still loading. */
  loading?: boolean;
  onEdit: (record: FactoryRecord) => void;
}

const PLACEHOLDER_CARDS = [0, 1, 2] as const;

/** The record the quoted-price review opens: the card's own lot, listed by its code. */
function unquotedRecord(lot: InventoryOverviewUnquotedLot): FactoryRecord {
  return {
    date: "",
    id: lot.lotCode,
    material: "",
    operation: {
      id: lot.lotCode,
      lines: [],
      selectedIds: [],
      values: { lotName: lot.name },
    },
    party: "",
    quantity: String(lot.slabCount),
    related: "",
  };
}

export function InventoryUnquotedLots({ loading = false, onEdit }: InventoryUnquotedLotsProps) {
  const userId = useSessionUserId();
  const overview = useInventoryOverview(userId);
  const { refetch } = overview;
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const lots = overview.data?.unquotedLots ?? [];
  const pending = loading || overview.isPending;
  // An unquoted lot always opens its quoted-price review: the section is editable for every role.
  const openLot = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const lot = lots.find((item) => item.lotCode === event.currentTarget.dataset.lot);
      if (lot) onEdit(unquotedRecord(lot));
    },
    [lots, onEdit]
  );

  if (overview.error) {
    return (
      <section aria-labelledby="inventory-unquoted-heading" className="flex min-w-0 flex-col gap-4">
        <h2 className="font-heading font-semibold text-lg" id="inventory-unquoted-heading">
          To view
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
            <Skeleton aria-hidden="true" className="h-4 w-28" />
            <Skeleton aria-hidden="true" className="h-3 w-32" />
          </li>
        ))}
      </ul>
    );
  } else if (lots.length > 0) {
    content = (
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {lots.map((lot) => {
          const lotName = lot.name.trim();
          const code = formatFactoryCode(lot.lotCode);
          const label = lotName ? `${lotName} · ${code}` : code;

          return (
            <li className="min-w-0 border bg-card" key={lot.lotCode}>
              <Button
                aria-label={`Set quoted price for ${label}`}
                className="h-full min-h-20 w-full justify-between gap-4 whitespace-normal px-4 py-4 text-left focus-visible:ring-inset has-data-[icon=inline-end]:pr-4"
                data-lot={lot.lotCode}
                onClick={openLot}
                type="button"
                variant="ghost"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="wrap-anywhere font-semibold text-sm">{label}</span>
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-normal text-muted-foreground tabular-nums">
                    <span>{pluralize(lot.slabCount, "slab")}</span>
                    <span aria-hidden="true">·</span>
                    <span>{decimal(Number(lot.area))} sq. ft.</span>
                  </span>
                </span>
                <ChevronRightIcon
                  aria-hidden="true"
                  className="text-muted-foreground"
                  data-icon="inline-end"
                />
              </Button>
            </li>
          );
        })}
      </ul>
    );
  } else {
    content = (
      <Empty className="border bg-card">
        <EmptyHeader>
          <EmptyTitle>No lots waiting</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section aria-labelledby="inventory-unquoted-heading" className="flex min-w-0 flex-col gap-4">
      <h2 className="font-heading font-semibold text-lg" id="inventory-unquoted-heading">
        To view
      </h2>
      {content}
    </section>
  );
}
