import {
  CENTIMETRES_PER_INCH,
  CENTIMETRES_PER_METRE,
  MILLIMETRES_PER_CENTIMETRE,
  MILLIMETRES_PER_METRE,
} from "@/constants/measurements";
import { getCurrentDressedPieces, getSawingInput } from "@/lib/factory/dressing";
import {
  type FactoryDraft,
  type FactoryRecords,
  numberValue,
  volume,
} from "@/lib/factory/factory-operations";
import {
  slabAreaSqFt,
  slabDimensionInches,
  slabSourceDimensions,
} from "@/lib/factory/slab-dimensions";
import {
  addExact,
  divideExact,
  floorExact,
  integerExact,
  multiplyExact,
  toExactFraction,
} from "@/utils/exact-decimal";

function floorDimensionInches(value: string): string {
  const inches = Number(value);
  if (!(value.trim() && Number.isFinite(inches))) {
    return value;
  }
  return String(Math.floor(inches));
}

export function withSawingSource(
  draft: FactoryDraft,
  code: string,
  records: FactoryRecords
): FactoryDraft {
  const piece = getCurrentDressedPieces(records).find((item) => item.id === code);
  const sourceDimensions = slabSourceDimensions(piece?.values ?? {}, draft.values);
  for (const key of ["length", "width"] as const) {
    sourceDimensions[key] = floorDimensionInches(sourceDimensions[key] ?? "");
  }
  return {
    ...draft,
    inputDressingId: piece?.dressingId,
    values: {
      ...draft.values,
      ...sourceDimensions,
      piece: code,
    },
  };
}

function slabFaceAreaSquareMetres(values: Record<string, string>): number {
  const lengthMetres =
    (slabDimensionInches(values, "length") * CENTIMETRES_PER_INCH) / CENTIMETRES_PER_METRE;
  const heightMetres =
    (slabDimensionInches(values, "width") * CENTIMETRES_PER_INCH) / CENTIMETRES_PER_METRE;
  return lengthMetres * heightMetres;
}

/**
 * Slab volume in m³ = length (in) × height (in) × 2.54² ÷ 100² × thickness (mm) ÷ 1000,
 * unrounded, matching the database's exact numeric volume.
 */
export function slabVolume(values: Record<string, string>): number {
  return (
    (slabFaceAreaSquareMetres(values) * numberValue(values, "thickness")) / MILLIMETRES_PER_METRE
  );
}

export function sawingSlabValues(draft: FactoryDraft, serial: number): Record<string, string> {
  const range = draft.sawingRanges?.find(
    (item) => serial >= Number(item.from) && serial <= Number(item.to)
  );
  return range ? { ...draft.values, length: range.length, width: range.width } : draft.values;
}

/** Slabs produced: the last range's serial when ranges are used, else the entered count. */
export function sawingSlabCount(draft: FactoryDraft): number {
  return draft.sawingRanges
    ? Number(draft.sawingRanges.at(-1)?.to || 0)
    : numberValue(draft.values, "count");
}

/**
 * Ideal slab count = floor((cut-axis width + kerf) / (thickness + kerf)), all in mm. n slabs
 * consume n·t + (n−1)·k, so the widest fit is (W + k) ÷ (t + k). Exact decimal arithmetic:
 * a boundary such as (245 + 5) ÷ (20 + 5) is 10, never 9.999… floored to 9.
 */
export function idealSlabCount(
  axisWidthCm: string | undefined,
  thicknessMm: string | undefined,
  kerfMm: string | undefined
): number {
  const thickness = Number(thicknessMm ?? "");
  if (!(Number.isFinite(thickness) && thickness > 0)) {
    return 0;
  }
  const widthCm = toExactFraction(axisWidthCm);
  const kerf = toExactFraction(kerfMm);
  const thicknessExact = toExactFraction(thicknessMm);
  if (!(widthCm && kerf && thicknessExact)) {
    // Not a decimal literal (a SQL cast would refuse it too): keep the float result rather
    // than inventing a different number.
    const width = Number(axisWidthCm ?? "");
    const kerfValue = Number(kerfMm ?? "");
    const widthMm = (Number.isFinite(width) ? width : 0) * MILLIMETRES_PER_CENTIMETRE;
    const validKerf = Number.isFinite(kerfValue) ? kerfValue : 0;
    return Math.floor((widthMm + validKerf) / (thickness + validKerf));
  }
  const widthMm = multiplyExact(widthCm, integerExact(MILLIMETRES_PER_CENTIMETRE));
  const quotient = divideExact(addExact(widthMm, kerf), addExact(thicknessExact, kerf));
  return quotient ? floorExact(quotient) : 0;
}

export function withSawingRangeValues(draft: FactoryDraft): FactoryDraft {
  if (!draft.sawingRanges) return draft;
  return {
    ...draft,
    values: {
      ...draft.values,
      count: draft.sawingRanges.at(-1)?.to ?? "",
      length: draft.sawingRanges[0]?.length ?? "",
      width: draft.sawingRanges[0]?.width ?? "",
    },
  };
}

/** Output area in sq. ft. = Σ length (in) × height (in) ÷ 144 over the produced slabs, unrounded. */
export function sawingOutputArea(draft: FactoryDraft): number {
  if (!draft.sawingRanges) {
    return slabAreaSqFt(draft.values) * numberValue(draft.values, "count");
  }
  const count = Math.max(0, Math.min(200, Math.floor(sawingSlabCount(draft))));
  let area = 0;
  for (let serial = 1; serial <= count; serial += 1) {
    area += slabAreaSqFt(sawingSlabValues(draft, serial));
  }
  return area;
}

export function getSlabSawingSource(draft: FactoryDraft, records: FactoryRecords) {
  const slab = records.slabs.find((record) => record.id === draft.id);
  const job = records.sawing.find((record) => record.id === slab?.related)?.operation;
  const piece = job ? getSawingInput(job, records) : undefined;
  return job && piece ? { job, piece } : undefined;
}

interface SlabMeasurementOverride {
  /** The job's own dimensions for that serial. */
  base: Record<string, string>;
  /** The measurement that counts: the saved override, or the candidate's unsaved edit. */
  values: Record<string, string>;
}

/**
 * Saved per-slab measurement edits for this job. Unedited slabs follow changes to the parent
 * job; only an explicit override survives replay of the source entry.
 */
function slabMeasurementOverrides(
  draft: FactoryDraft,
  records: FactoryRecords,
  candidate: FactoryDraft | undefined,
  count: number
): SlabMeasurementOverride[] {
  const overrides: SlabMeasurementOverride[] = [];
  for (const slab of records.slabs) {
    if (slab.related !== draft.id || !slab.operation) {
      continue;
    }
    const serial = Number(slab.id.slice(slab.id.lastIndexOf("-S") + 2));
    if (!Number.isInteger(serial) || serial < 1 || serial > count) {
      continue;
    }
    const base = sawingSlabValues(draft, serial);
    overrides.push({
      base,
      values:
        candidate?.id === slab.id ? candidate.values : { ...base, ...slab.operation.measurements },
    });
  }
  return overrides;
}

/** Volume in m³ of every slab produced by the ranges, in serial order (200 slabs at most). */
function rangeOutputVolume(draft: FactoryDraft, count: number): number {
  let outputVolume = 0;
  for (let serial = 1; serial <= Math.min(count, 200); serial += 1) {
    outputVolume += slabVolume(sawingSlabValues(draft, serial));
  }
  return outputVolume;
}

/**
 * Sawing volumes in m³, all unrounded. Output volume = Σ measured slab volumes (range or job
 * dimensions, replaced where a slab carries a saved override). Wastage = dressed-piece input
 * volume − output volume; the dimensional part of it is Σ(measured slab area − source face area)
 * × slab thickness, and the remainder covers kerf and the unused part of the piece. Rebuilt from
 * measurements on every call, never accumulated as a delta.
 */
export function getSawingWastage(
  draft: FactoryDraft,
  records: FactoryRecords,
  candidate?: FactoryDraft
) {
  const piece = getSawingInput(draft, records);
  const count = sawingSlabCount(draft);
  const thicknessMm = numberValue(draft.values, "thickness");
  const sourceFaceArea = slabFaceAreaSquareMetres(
    slabSourceDimensions(piece?.values ?? {}, draft.values)
  );
  const overrides = slabMeasurementOverrides(draft, records, candidate, count);

  const jobOutputVolume = draft.sawingRanges
    ? rangeOutputVolume(draft, count)
    : slabVolume(draft.values) * count;
  const outputVolume = overrides.reduce(
    (sum, override) => sum + (slabVolume(override.values) - slabVolume(override.base)),
    jobOutputVolume
  );
  const jobFullFaceVolume = sourceFaceArea * (thicknessMm / MILLIMETRES_PER_METRE) * count;
  const fullFaceOutputVolume = overrides.reduce(
    (sum, override) =>
      sum +
      (sourceFaceArea * (numberValue(override.values, "thickness") - thicknessMm)) /
        MILLIMETRES_PER_METRE,
    jobFullFaceVolume
  );

  const inputVolume = volume(piece?.values ?? {});
  return {
    dimensionalWastage: fullFaceOutputVolume - outputVolume,
    inputVolume,
    otherLoss: inputVolume - fullFaceOutputVolume,
    outputVolume,
    wastage: inputVolume - outputVolume,
  };
}
