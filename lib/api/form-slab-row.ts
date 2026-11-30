import { z } from "zod";

/**
 * One slab row of a form-context read (`app_private.form_slab_rows`): the `list_sawing` fields,
 * validated once for every route that returns them.
 */
export const formSlabRowSchema = z.object({
  base_cost: z.string().nullable(),
  code: z.string(),
  colour_name: z.string(),
  cost: z.string().nullable(),
  cut_axis: z.enum(["width", "height"]),
  height: z.string(),
  height_override: z.boolean(),
  length: z.string(),
  length_override: z.boolean(),
  lot_code: z.string().nullable(),
  notes: z.string(),
  piece_code: z.string(),
  quarry_id: z.uuid(),
  quarry_name: z.string(),
  sawed_out: z.string(),
  sawing_cost: z.string().nullable(),
  sawing_number: z.number().int().positive(),
  scrap_cost: z.string().nullable(),
  serial: z.number().int().positive(),
  slab_id: z.uuid(),
  stage: z.string(),
  status: z.string(),
  thickness: z.string(),
  thickness_override: z.boolean(),
  version: z.number().int().positive(),
});

type FormSlabRowBody = z.infer<typeof formSlabRowSchema>;

/** The served row in the client's `FormSlabRow` shape. */
export function formSlabRow(row: FormSlabRowBody) {
  return {
    baseCost: row.base_cost,
    code: row.code,
    colourName: row.colour_name,
    cost: row.cost,
    cutAxis: row.cut_axis,
    height: row.height,
    heightOverride: row.height_override,
    length: row.length,
    lengthOverride: row.length_override,
    lotCode: row.lot_code,
    notes: row.notes,
    pieceCode: row.piece_code,
    quarryId: row.quarry_id,
    quarryName: row.quarry_name,
    sawedOut: row.sawed_out,
    sawingCost: row.sawing_cost,
    sawingNumber: row.sawing_number,
    scrapCost: row.scrap_cost,
    serial: row.serial,
    slabId: row.slab_id,
    stage: row.stage,
    status: row.status,
    thickness: row.thickness,
    thicknessOverride: row.thickness_override,
    version: row.version,
  };
}
