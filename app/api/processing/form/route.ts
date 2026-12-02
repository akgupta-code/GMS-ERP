import { z } from "zod";
import { formSlabRow, formSlabRowSchema } from "@/lib/api/form-slab-row";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const PROCESSING_CODE = z
  .string()
  .regex(/^PRC-(0*[1-9]\d*)$/)
  .transform((value) => Number(value.slice("PRC-".length)));

const entryLineSchema = z.object({
  applied_rate: z.string().nullable(),
  consumable_id: z.uuid(),
  item: z.string(),
  line_key: z.string(),
  processed_area: z.string(),
  unit: z.string(),
});

const entrySchema = z.object({
  line_id: z.uuid(),
  lines: z.array(entryLineSchema),
  machine_name: z.string(),
  material: z.string(),
  notes: z.string(),
  processing_id: z.uuid(),
  processing_number: z.number().int().positive(),
  scrap_after_processing: z.boolean(),
  scrap_reason: z.string(),
  scrapped_codes: z.array(z.string()),
  slab_codes: z.array(z.string()),
  stage: z.string(),
  started_at: z.string(),
  version: z.number().int(),
});

const formSchema = z.object({
  default_stage: z.string(),
  entry: entrySchema.nullable(),
  next_reference: z.string(),
  slabs: z.array(formSlabRowSchema),
});

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

function unknownParametersError() {
  return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid processing form parameters."));
}

export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const params = new URL(request.url).searchParams;
  for (const key of params.keys()) {
    if (key !== "processing") return unknownParametersError();
  }
  let processingNumber: number | null = null;
  const processingCode = params.get("processing");
  if (processingCode !== null) {
    const parsedCode = PROCESSING_CODE.safeParse(processingCode);
    if (!(parsedCode.success && Number.isSafeInteger(parsedCode.data))) {
      return noStore(createErrorResponse("NOT_FOUND", "Processing job not found.", 404));
    }
    processingNumber = parsedCode.data;
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_processing_form", {
      p_processing_number: processingNumber,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_processing_form returned no data" },
      method: request.method,
      route: "/api/processing/form",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The processing form could not be loaded.", 500)
    );
  }

  const form = formSchema.safeParse(data);
  if (!form.success) {
    logDatabaseError({
      error: { message: "get_processing_form returned no usable body" },
      method: request.method,
      route: "/api/processing/form",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The processing form could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse({
      defaultStage: form.data.default_stage,
      entry:
        form.data.entry === null
          ? null
          : {
              lineId: form.data.entry.line_id,
              lines: form.data.entry.lines.map((line) => ({
                appliedRate: line.applied_rate,
                consumableId: line.consumable_id,
                item: line.item,
                lineKey: line.line_key,
                processedArea: line.processed_area,
                unit: line.unit,
              })),
              machineName: form.data.entry.machine_name,
              material: form.data.entry.material,
              notes: form.data.entry.notes,
              processingId: form.data.entry.processing_id,
              processingNumber: form.data.entry.processing_number,
              scrapAfterProcessing: form.data.entry.scrap_after_processing,
              scrappedCodes: form.data.entry.scrapped_codes,
              scrapReason: form.data.entry.scrap_reason,
              slabCodes: form.data.entry.slab_codes,
              stage: form.data.entry.stage,
              startedAt: form.data.entry.started_at,
              version: form.data.entry.version,
            },
      nextReference: form.data.next_reference,
      slabs: form.data.slabs.map(formSlabRow),
    })
  );
}
