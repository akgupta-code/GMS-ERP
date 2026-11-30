"use client";

import { PlusIcon, RecycleIcon } from "lucide-react";
import { LoadingAction } from "@/components/shared/loading-action";
import { ScrapHistoryTable } from "@/components/tables/scrap-history-table";
import { ScrapInventoryTable } from "@/components/tables/scrap-inventory-table";

interface ScrapInventoryProps {
  loading: boolean;
  onScrap: () => void;
  userId: string;
}

export function ScrapInventory({ loading, onScrap, userId }: ScrapInventoryProps) {
  return (
    <section className="flex min-w-0 flex-col gap-6">
      <div className="erp-records-heading flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="sr-only md:not-sr-only">
          <h1 className="font-heading font-semibold text-3xl tracking-tight">Scrap Inventory</h1>
        </div>
        <LoadingAction
          aria-label="Record scrap"
          className="erp-new-record-action"
          loading={loading}
          onClick={onScrap}
        >
          <PlusIcon aria-hidden="true" className="erp-mobile-only" data-icon="inline-start" />
          <RecycleIcon className="erp-desktop-only" data-icon="inline-start" />
          <span className="erp-new-record-label">Record scrap</span>
        </LoadingAction>
      </div>
      <ScrapInventoryTable userId={userId} />
      <section aria-labelledby="scrap-history-heading" className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <h2 className="font-heading font-semibold text-lg" id="scrap-history-heading">
            Scrap history
          </h2>
        </div>
        <ScrapHistoryTable userId={userId} />
      </section>
    </section>
  );
}
