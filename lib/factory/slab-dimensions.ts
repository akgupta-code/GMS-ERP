import {
  CENTIMETRES_PER_INCH,
  SLAB_DIMENSION_DECIMAL_PLACES,
  SQUARE_INCHES_PER_SQUARE_FOOT,
} from "@/constants/measurements";
import type { FactoryRecord } from "@/lib/factory/data";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import {
  divideExact,
  type ExactFraction,
  integerExact,
  multiplyExact,
  toExactFraction,
} from "@/utils/exact-decimal";

/** Slab/sale inches may exceed the source by float-conversion noise only; SQL allows 1e-9. */
const DIMENSION_TOLERANCE_INCHES = 1e-9;
const SQUARE_INCHES_IN_A_SQUARE_FOOT = integerExact(SQUARE_INCHES_PER_SQUARE_FOOT);

// Unmarked legacy slab/sawing dimensions are centimetres, never inferred by magnitude.
export function slabDimensionInches(values: Record<string, string>, key: "length" | "width") {
  const value = Number(values[key]);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return values.dimensionUnit === "in" ? value : value / CENTIMETRES_PER_INCH;
}

/**
 * Square feet from inch dimensions as an exact fraction: length (in) × height (in) ÷ 144.
 * `null` when a dimension is not a decimal literal; the caller decides the fallback.
 */
export function exactAreaSqFt(
  lengthIn: string | undefined,
  heightIn: string | undefined
): ExactFraction | null {
  const length = toExactFraction(lengthIn);
  const height = toExactFraction(heightIn);
  const area = length && height ? multiplyExact(length, height) : null;
  return area ? divideExact(area, SQUARE_INCHES_IN_A_SQUARE_FOOT) : null;
}

/**
 * Inventory slab area in sq. ft. = length (in) × height (in) ÷ 144, unrounded: the database
 * keeps slab areas as exact numeric and prices costs from them, so rounding here would reprice.
 */
export function slabAreaSqFt(values: Record<string, string>) {
  return (
    (slabDimensionInches(values, "length") * slabDimensionInches(values, "width")) /
    SQUARE_INCHES_PER_SQUARE_FOOT
  );
}

export function slabDimensionText(values: Record<string, string>) {
  const dimension = (key: "length" | "width") =>
    values[key]?.trim()
      ? slabDimensionInches(values, key).toLocaleString("en-IN", {
          maximumFractionDigits: SLAB_DIMENSION_DECIMAL_PLACES,
          minimumFractionDigits: SLAB_DIMENSION_DECIMAL_PLACES,
        })
      : "—";
  return `${dimension("length")} × ${dimension("width")} in`;
}

// Unmarked historical jobs cut along height; new jobs explicitly cut along width.
export function getSawingCutAxis(values: Record<string, string>): "width" | "height" {
  return values.cutAxis === "width" ? "width" : "height";
}

export function slabSourceDimensions(
  piece: Record<string, string>,
  sawing: Record<string, string>
): Record<string, string> {
  const heightKey = getSawingCutAxis(sawing) === "width" ? "height" : "width";
  return {
    dimensionUnit: "in",
    length: piece.length ? String(Number(piece.length) / CENTIMETRES_PER_INCH) : "",
    width: piece[heightKey] ? String(Number(piece[heightKey]) / CENTIMETRES_PER_INCH) : "",
  };
}

/**
 * True when a measured slab dimension exceeds its dressed-piece source. Both sides are inches;
 * the 1e-9 allowance matches `check_sawing_shape` in the database, which accepts exactly that
 * absolute overrun so a cm→in round trip cannot reject an exact match.
 */
export function slabExceedsPiece(
  slab: Record<string, string>,
  piece: Record<string, string>,
  sawing: Record<string, string> = slab
): boolean {
  const source = slabSourceDimensions(piece, sawing);
  return (["length", "width"] as const).some((key) => {
    const maximum = Number(source[key]);
    const measured = slabDimensionInches(slab, key);
    return measured - maximum > DIMENSION_TOLERANCE_INCHES;
  });
}

function inchesFromCentimetres(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const centimetres = Number(value);
  if (!(value.trim() && Number.isFinite(centimetres)) || centimetres <= 0) {
    throw new Error("Saved slab dimensions could not be converted to inches.");
  }
  // Keep full numeric precision. Rounding dimensions here would reprice existing output.
  return String(centimetres / CENTIMETRES_PER_INCH);
}

export function migrateSlabDraft(draft: FactoryDraft): FactoryDraft {
  if (draft.values.dimensionUnit === "in") {
    return draft;
  }
  if (Object.hasOwn(draft.values, "dimensionUnit") && draft.values.dimensionUnit !== "cm") {
    throw new Error("Saved slab dimensions have an unsupported unit.");
  }
  const values: Record<string, string> = { ...draft.values, dimensionUnit: "in" };
  for (const key of ["length", "width"] as const) {
    const converted = inchesFromCentimetres(draft.values[key]);
    if (converted !== undefined) {
      values[key] = converted;
    }
  }
  const measurements = draft.measurements ? { ...draft.measurements } : undefined;
  if (measurements) {
    for (const key of ["length", "width"] as const) {
      const converted = inchesFromCentimetres(measurements[key]);
      if (converted !== undefined) {
        measurements[key] = converted;
      }
    }
  }
  return { ...draft, ...(measurements ? { measurements } : {}), values };
}

// Shape/unit upgrade only: do not replay production, regenerate IDs, or alter sale-area snapshots.
export function migrateSlabMeasurements(records: FactoryRecords): FactoryRecords {
  const migrate = (record: FactoryRecord): FactoryRecord =>
    record.operation ? { ...record, operation: migrateSlabDraft(record.operation) } : record;
  return { ...records, sawing: records.sawing.map(migrate), slabs: records.slabs.map(migrate) };
}
