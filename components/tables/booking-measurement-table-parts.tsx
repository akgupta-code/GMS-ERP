"use client";

import { Fragment, useCallback } from "react";
import { OperationInput } from "@/components/forms/fields/operation-input";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { Checkbox } from "@/components/ui/checkbox";
import { TableBody, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { getRootBlockCode } from "@/lib/factory/dressing";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, type FactoryLine } from "@/lib/factory/factory-operations";
import { bookingArea, displayBookingDimension } from "@/lib/sales/sale-bookings";
import type { BookingUnit } from "@/types/sale-booking";
import { pluralize } from "@/utils/pluralize";

export type MeasurementGroup = readonly [string, FactoryLine[]];

function formatDimension(value: string | undefined, unit: BookingUnit): string {
  const dimension = displayBookingDimension(value, unit);
  return dimension ? decimal(Number(dimension)) : "—";
}

function formatSlabSequence(code: string, showPiece: boolean): string {
  if (showPiece) return code.split("/").at(-1) ?? code;
  const [, serial] = code.split("-S");
  return serial ? `S-${serial}` : code;
}

export function groupLinesByBlock(lines: FactoryLine[]): MeasurementGroup[] {
  const groups = new Map<string, FactoryLine[]>();
  for (const line of lines) {
    const block = getRootBlockCode(line.id.split("-S")[0]);
    const group = groups.get(block);
    if (group) group.push(line);
    else groups.set(block, [line]);
  }
  return [...groups];
}

interface BookingMeasurementRowProps {
  /** The server's areas for this slab, when the caller already computed them. */
  areas?: { actual: number; billed: number };
  editable: boolean;
  included: boolean;
  line: FactoryLine;
  onInclude?: (id: string, included: boolean) => void;
  onValueChange?: (key: string, value: string) => void;
  selectable: boolean;
  showActual: boolean;
  showLot: boolean;
  showPiece: boolean;
  unit: BookingUnit;
}

function BookingMeasurementRow({
  areas,
  editable,
  selectable,
  included,
  line,
  onValueChange,
  onInclude,
  showActual,
  showLot,
  showPiece,
  unit,
}: BookingMeasurementRowProps) {
  const slabCode = formatFactoryCode(line.id);
  const slabLabel = showLot ? slabCode : formatSlabSequence(slabCode, showPiece);
  const actualArea = areas?.actual ?? bookingArea(line.values, "actual");
  const billedArea = areas?.billed ?? bookingArea(line.values, "billed");
  const changeInclude = useCallback(
    (checked: boolean) => onInclude?.(line.id, checked),
    [line.id, onInclude]
  );
  return (
    <TableRow
      className="h-12 data-[measurement-disabled=true]:bg-muted/20 data-[measurement-disabled=true]:text-muted-foreground"
      data-measurement-disabled={editable && !included}
    >
      {selectable === true && (
        <TableCell>
          <Checkbox
            aria-label={`Include ${slabCode}`}
            checked={included}
            onCheckedChange={changeInclude}
          />
        </TableCell>
      )}
      <TableCell className="font-mono">{slabLabel}</TableCell>
      {showLot === true && <TableCell>{formatFactoryCode(line.values.lot)}</TableCell>}
      {(["billedLength", "billedHeight"] as const).map((key) => (
        <Fragment key={key}>
          {showActual ? (
            <TableCell className="text-right tabular-nums">
              {formatDimension(
                line.values[key === "billedLength" ? "actualLength" : "actualHeight"],
                unit
              )}
            </TableCell>
          ) : null}
          <TableCell className="text-right tabular-nums">
            <div className="ml-auto flex h-8 w-32 items-center justify-end [&_input]:text-right [&_input]:tabular-nums">
              {editable && included && onValueChange ? (
                <OperationInput
                  displayDecimalPlaces={2}
                  field={{
                    key: `${line.id}::${key}`,
                    label: `${slabCode} billed ${key === "billedLength" ? "length" : "height"} (${unit})`,
                    type: "number",
                  }}
                  hideLabel
                  onChange={onValueChange}
                  value={displayBookingDimension(line.values[key] ?? "", unit)}
                />
              ) : (
                <span className="px-3">{formatDimension(line.values[key], unit)}</span>
              )}
            </div>
          </TableCell>
        </Fragment>
      ))}
      {showActual ? (
        <TableCell className="text-right tabular-nums">{decimal(actualArea)}</TableCell>
      ) : null}
      <TableCell className="text-right tabular-nums">
        {billedArea > 0 ? decimal(billedArea) : "—"}
      </TableCell>
    </TableRow>
  );
}

export interface BookingMeasurementTableShellProps {
  /** Server-computed areas per slab id; absent in the edit form, which computes its own. */
  areas?: ReadonlyMap<string, { actual: number; billed: number }>;
  editable: boolean;
  /** The rows to render, already filtered and grouped by the caller's variant. */
  groups: readonly MeasurementGroup[];
  lotId?: string;
  onInclude?: (id: string, included: boolean) => void;
  onSelectAll?: (checked: boolean) => void;
  onValueChange?: (key: string, value: string) => void;
  selectable: boolean;
  selected: ReadonlySet<string>;
  selectedCount: number;
  selectionLabel?: string;
  showActual: boolean;
  unit: BookingUnit;
}

/**
 * The shared measurement sheet: header, block strips, row markup and formatting. The read and edit
 * variants resolve the options and state this layer renders, so both emit the same DOM.
 * The `Table` wrapper reads its header from its direct children, so the header must stay here.
 */
export function BookingMeasurementTableShell({
  areas,
  editable,
  groups,
  lotId,
  onInclude,
  onSelectAll,
  onValueChange,
  selectable,
  selected,
  selectedCount,
  selectionLabel,
  showActual,
  unit,
}: BookingMeasurementTableShellProps) {
  const lineCount = groups.reduce((count, [, lines]) => count + lines.length, 0);
  return (
    <Table
      aria-label={`Slab measurement sheet${lotId === undefined ? "" : ` for ${formatFactoryCode(lotId)}, grouped by source block`} in ${unit === "in" ? "inches" : "centimetres"}, newest additions first${lotId === undefined ? "" : " within each block"}`}
      tableId={lotId === undefined ? "booking-measurement-table" : "booking-lot-measurement-table"}
    >
      <TableHeader className="sticky top-0 z-10 bg-card">
        <TableRow>
          {selectable === true && (
            <TableHead
              className="w-12"
              data-column-id="selection"
              data-column-label="Selection"
              data-column-role="selection"
            >
              <Checkbox
                aria-label={
                  lotId === undefined
                    ? selectionLabel
                    : `${selectionLabel} in ${formatFactoryCode(lotId)}`
                }
                checked={lineCount > 0 && selectedCount === lineCount}
                indeterminate={selectedCount > 0 && selectedCount < lineCount}
                onCheckedChange={onSelectAll}
              />
            </TableHead>
          )}
          <TableHead>{lotId === undefined ? "Slab UIN" : "Slab sequence"}</TableHead>
          {lotId === undefined && <TableHead>Lot</TableHead>}
          {showActual ? (
            <TableHead className="w-28 text-right" data-column-id="actual-length">
              Actual L ({unit})
            </TableHead>
          ) : null}
          <TableHead className="w-36 pr-5 text-right" data-column-id="billed-length">
            Billed L ({unit})
          </TableHead>
          {showActual ? (
            <TableHead className="w-28 text-right" data-column-id="actual-height">
              Actual H ({unit})
            </TableHead>
          ) : null}
          <TableHead className="w-36 pr-5 text-right" data-column-id="billed-height">
            Billed H ({unit})
          </TableHead>
          {showActual ? <TableHead className="w-28 text-right">Actual sq. ft.</TableHead> : null}
          <TableHead className="w-28 text-right">Billed sq. ft.</TableHead>
        </TableRow>
      </TableHeader>
      {groups.map(([block, blockLines]) => {
        const showPiece =
          new Set(blockLines.map((line) => formatFactoryCode(line.id).split("-S")[0])).size > 1;
        return (
          <TableBody key={block}>
            {lotId !== undefined && (
              <TableRow className="bg-muted/50">
                <TableHead colSpan={4 + Number(selectable) + (showActual ? 3 : 0)} scope="rowgroup">
                  <div className="flex items-center justify-between gap-4">
                    <span>Block {formatFactoryCode(block)}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {pluralize(blockLines.length, "slab")}
                    </span>
                  </div>
                </TableHead>
              </TableRow>
            )}
            {blockLines.map((line) => (
              <BookingMeasurementRow
                areas={areas?.get(line.id)}
                editable={editable}
                included={selected.has(line.id)}
                key={line.id}
                line={line}
                onInclude={onInclude}
                onValueChange={onValueChange}
                selectable={selectable}
                showActual={showActual}
                showLot={lotId === undefined}
                showPiece={showPiece}
                unit={unit}
              />
            ))}
          </TableBody>
        );
      })}
    </Table>
  );
}
