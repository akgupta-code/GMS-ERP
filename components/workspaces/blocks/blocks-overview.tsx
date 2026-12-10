"use client";

import { ChevronDownIcon } from "lucide-react";
import { useCallback, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { TableBodySkeleton } from "@/components/tables/shared/table-body-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { TableBody, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { BlockActivityPeriodPicker } from "@/components/workspaces/blocks/block-activity-period-picker";
import { ProductionMetrics } from "@/components/workspaces/production/production-metrics";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { useSessionState } from "@/hooks/use-session-state";
import { decimal } from "@/lib/factory/factory-operations";
import { blockActivityPeriodSchema } from "@/lib/validations/session-state";
import { useBlocksOverview } from "@/queries/blocks-overview/use-blocks-overview";
import type {
  BlocksOverviewCarrier,
  BlocksOverview as BlocksOverviewData,
} from "@/types/blocks-overview";
import type { BlockActivityPeriod } from "@/types/production-reports";
import {
  restoreBlockActivityPeriod,
  storedBlockActivityPeriod,
} from "@/utils/block-activity-period";
import { errorMessage } from "@/utils/error-message";
import { formatAmount } from "@/utils/format-money";
import { isTableLoading } from "@/utils/record-table";

interface BlocksOverviewProps {
  /** True while the records behind the page are still loading. */
  loading?: boolean;
}

/** What an employee's read carries: no cost columns and no carrier rows. */
const EMPTY_OVERVIEW: BlocksOverviewData = {
  activity: {
    purchaseCost: null,
    purchased: 0,
    quarries: [],
    received: 0,
    transportCost: null,
    trips: 0,
  },
  carriers: null,
  gantryAvailable: "0",
  stock: [],
};

const NO_CARRIERS: BlocksOverviewCarrier[] = [];

const DEFAULT_BLOCK_PERIOD: BlockActivityPeriod = { preset: "this-month", range: null };

export function BlocksOverview({ loading = false }: BlocksOverviewProps) {
  const { role } = useRole();
  const userId = useSessionUserId();
  const [storedPeriod, setStoredPeriod, periodReady] = useSessionState(
    SESSION_STATE_KEYS.blocksPeriod,
    blockActivityPeriodSchema,
    DEFAULT_BLOCK_PERIOD
  );
  const period = useMemo(() => restoreBlockActivityPeriod(storedPeriod), [storedPeriod]);
  const setPeriod = useCallback(
    (next: BlockActivityPeriod) => setStoredPeriod(storedBlockActivityPeriod(next)),
    [setStoredPeriod]
  );
  const overview = useBlocksOverview(userId, period.range, periodReady);
  const { refetch } = overview;
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const pending = loading || !periodReady || isTableLoading(overview);
  const data = overview.data ?? EMPTY_OVERVIEW;
  const { activity, carriers: carrierRows, gantryAvailable, stock } = data;
  const { quarries } = activity;
  const carriers = carrierRows ?? NO_CARRIERS;
  const available = Number(gantryAvailable);
  if (overview.error) {
    return (
      <section aria-label="Block overview" className="flex flex-col gap-5">
        <DataAreaError
          message={errorMessage(overview.error, "The block overview could not be loaded.")}
          onRetry={retry}
        />
      </section>
    );
  }
  return (
    <section aria-label="Block overview" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="ml-auto flex flex-wrap items-end gap-2">
          {periodReady ? (
            <BlockActivityPeriodPicker onChange={setPeriod} value={period} />
          ) : (
            <Skeleton aria-hidden="true" className="h-8 w-40" />
          )}
        </div>
      </div>
      <ProductionMetrics
        items={[
          {
            label: "Blocks purchased",
            value: String(activity.purchased),
          },
          {
            label: "Blocks received",
            value: String(activity.received),
          },
          ...(role === "admin"
            ? [
                { label: "Purchase total", value: formatAmount(activity.purchaseCost ?? 0) },
                {
                  label: "Transport total",
                  value: formatAmount(activity.transportCost ?? 0),
                },
              ]
            : [
                {
                  label: "Transport trips",
                  value: String(activity.trips),
                },
                {
                  label: "Gantry available",
                  value: `${decimal(available, 3)} m³`,
                },
              ]),
        ]}
        loading={pending}
      />
      <div className="flex flex-col gap-3">
        <h2 className="font-heading font-semibold text-lg">By quarry</h2>
        <div className="max-h-96 overflow-auto border bg-card">
          <Table tableId="blocks-by-quarry">
            <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
              <TableRow>
                <TableHead className="font-semibold text-xs">Quarry</TableHead>
                <TableHead className="text-right font-semibold text-xs">Purchased</TableHead>
                <TableHead className="text-right font-semibold text-xs">Received</TableHead>
                <TableHead className="text-right font-semibold text-xs">
                  Awaiting receipt
                  <span className="block font-normal text-muted-foreground">
                    Backlog · all dates
                  </span>
                </TableHead>
                <TableHead className="text-right font-semibold text-xs">Trips</TableHead>
              </TableRow>
            </TableHeader>
            {pending ? (
              <TableBodySkeleton columns={5} rows={3} />
            ) : (
              <TableBody>
                {quarries.map((row) => (
                  <TableRow key={row.quarry}>
                    <TableCell className="font-medium">{row.quarry}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.purchased}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.received}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.awaiting}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.trips}</TableCell>
                  </TableRow>
                ))}
                {quarries.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5}>No purchases or receipts recorded.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            )}
          </Table>
        </div>
      </div>
      {role === "admin" && (
        <details className="group/costs border bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            Purchase and transport cost breakdown
            <ChevronDownIcon
              aria-hidden="true"
              className="size-4 shrink-0 group-open/costs:rotate-180"
            />
          </summary>
          <div className="grid min-w-0 gap-5 px-4 pb-4 xl:grid-cols-2">
            <div className="min-w-0">
              <Table tableId="block-costs-by-quarry">
                <TableHeader>
                  <TableRow>
                    <TableHead>Quarry</TableHead>
                    <TableHead className="text-right">Purchases</TableHead>
                    <TableHead className="text-right">Transport</TableHead>
                  </TableRow>
                </TableHeader>
                {pending ? (
                  <TableBodySkeleton columns={3} rows={3} />
                ) : (
                  <TableBody>
                    {quarries.map((row) => (
                      <TableRow key={row.quarry}>
                        <TableCell>{row.quarry}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatAmount(row.purchaseCost ?? 0)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatAmount(row.transportCost ?? 0)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {quarries.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3}>No costs in this period.</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                )}
              </Table>
            </div>
            <div className="min-w-0">
              <Table tableId="transport-by-carrier">
                <TableHeader>
                  <TableRow>
                    <TableHead>Carrier</TableHead>
                    <TableHead className="text-right">Trips</TableHead>
                    <TableHead className="text-right">Transport</TableHead>
                  </TableRow>
                </TableHeader>
                {pending ? (
                  <TableBodySkeleton columns={3} rows={3} />
                ) : (
                  <TableBody>
                    {carriers.map((row) => (
                      <TableRow key={row.name}>
                        <TableCell>{row.name}</TableCell>
                        <TableCell className="text-right tabular-nums">{row.trips}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatAmount(row.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {carriers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3}>No transport in this period.</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                )}
              </Table>
            </div>
          </div>
        </details>
      )}
      <section aria-labelledby="gantry-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-heading font-semibold text-lg" id="gantry-heading">
            Available in gantry
          </h2>
          {pending ? (
            <Skeleton aria-hidden="true" className="h-6 w-28" />
          ) : (
            <p className="font-semibold text-xl tabular-nums">
              {decimal(available, 3)} m³{" "}
              <span className="font-normal text-muted-foreground text-xs">· all dates</span>
            </p>
          )}
        </div>
        <div className="max-h-96 overflow-auto border bg-card">
          <Table tableId="gantry-stock">
            <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
              <TableRow>
                <TableHead className="font-semibold text-xs">Quarry</TableHead>
                <TableHead className="text-right font-semibold text-xs">Undressed blocks</TableHead>
                <TableHead className="text-right font-semibold text-xs">Dressed pieces</TableHead>
                <TableHead className="text-right font-semibold text-xs">Available m³</TableHead>
              </TableRow>
            </TableHeader>
            {pending ? (
              <TableBodySkeleton columns={4} rows={3} />
            ) : (
              <TableBody>
                {stock.map((row) => (
                  <TableRow key={row.quarry}>
                    <TableCell className="font-medium">{row.quarry}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.undressed}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.dressed}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {decimal(Number(row.undressedVolume) + Number(row.dressedVolume), 3)}
                    </TableCell>
                  </TableRow>
                ))}
                {stock.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4}>No blocks or dressed pieces available.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            )}
          </Table>
        </div>
      </section>
    </section>
  );
}
