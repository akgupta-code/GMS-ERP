"use client";

import { useCallback } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { TableBodySkeleton } from "@/components/tables/shared/table-body-skeleton";
import { TableBody, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { ProductionMetrics } from "@/components/workspaces/production/production-metrics";
import { decimal } from "@/lib/factory/factory-operations";
import { useDressingOverview } from "@/queries/dressing-overview/use-dressing-overview";
import type { DressingOverview as DressingOverviewData } from "@/types/dressing-overview";
import { errorMessage } from "@/utils/error-message";

interface DressingOverviewProps {
  /** True while the records behind the figures are still loading. */
  loading?: boolean;
}

/** The figures the cards and the stock table show before the read lands. */
const EMPTY_OVERVIEW: DressingOverviewData = {
  awaitingDressing: 0,
  dressedAvailable: 0,
  stock: [],
  wastagePercent: null,
  wastageTotal: "0",
};

export function DressingOverview({ loading = false }: DressingOverviewProps) {
  const userId = useSessionUserId();
  const overview = useDressingOverview(userId);
  const { refetch } = overview;
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const pending = loading || overview.isPending;
  const data = overview.data ?? EMPTY_OVERVIEW;
  const { awaitingDressing, dressedAvailable, stock, wastagePercent, wastageTotal } = data;
  if (overview.error) {
    return (
      <section aria-label="Dressing overview" className="flex flex-col gap-5">
        <DataAreaError
          message={errorMessage(overview.error, "The dressing overview could not be loaded.")}
          onRetry={retry}
        />
      </section>
    );
  }
  return (
    <section aria-label="Dressing overview" className="flex flex-col gap-5">
      <ProductionMetrics
        items={[
          {
            label: "Awaiting dressing",
            value: String(awaitingDressing),
          },
          {
            label: "Dressed pieces available",
            value: String(dressedAvailable),
          },
          {
            label: "Average dressing wastage",
            value: wastagePercent === null ? "—" : `${decimal(Number(wastagePercent))}%`,
          },
          {
            label: "Total dressing loss",
            value: `${decimal(Number(wastageTotal), 3)} m³`,
          },
        ]}
        loading={pending}
      />
      <div className="flex flex-col gap-3">
        <h2 className="font-heading font-semibold text-lg">Dressing stock by quarry</h2>
        <div className="max-h-96 overflow-auto border bg-card">
          <Table tableId="dressing-overview">
            <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
              <TableRow>
                <TableHead className="font-semibold text-xs">Quarry</TableHead>
                <TableHead className="text-right font-semibold text-xs">
                  Awaiting dressing
                </TableHead>
                <TableHead className="text-right font-semibold text-xs">
                  Dressed pieces available
                </TableHead>
                <TableHead className="text-right font-semibold text-xs">
                  Available dressed m³
                </TableHead>
              </TableRow>
            </TableHeader>
            {pending ? (
              <TableBodySkeleton columns={4} rows={3} />
            ) : (
              <TableBody>
                {stock.map((row) => (
                  <TableRow key={row.quarry}>
                    <TableCell className="font-medium">{row.quarry}</TableCell>
                    <TableCell className="text-right">{row.undressed}</TableCell>
                    <TableCell className="text-right">{row.dressed}</TableCell>
                    <TableCell className="text-right">
                      {decimal(Number(row.dressedVolume), 3)}
                    </TableCell>
                  </TableRow>
                ))}
                {stock.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4}>No received blocks or unsawn dressed pieces.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            )}
          </Table>
        </div>
      </div>
    </section>
  );
}
