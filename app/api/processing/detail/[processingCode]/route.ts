import { z } from "zod";
import { PROCESSING_STAGES } from "@/constants/consumables";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface ProcessingDetailRouteContext {
  params: Promise<{ processingCode: string }>;
}

const PROCESSING_CODE = z
  .string()
  .regex(/^PRC-(0*[1-9]\d*)$/)
  .transform((value) => Number(value.slice("PRC-".length)));

const lineSchema = z.object({
  cost: z.string().nullable(),
  item: z.string(),
  line_key: z.string(),
  processed_area: z.string(),
  unit: z.string(),
});

const detailSchema = z.object({
  good_count: z.number().int().nonnegative(),
  lines: z.array(lineSchema),
  machine_name: z.string(),
  processing_cost: z.string().nullable(),
  processing_number: z.number().int().positive(),
  scrapped_count: z.number().int().nonnegative(),
  selected_codes: z.array(z.string()),
  slab_uins: z.string(),
  source_jobs: z.array(z.string()),
  stage: z.enum(PROCESSING_STAGES),
  started_at: z.string(),
});

const notFoundError = () => createErrorResponse("NOT_FOUND", "Processing job not found.", 404);

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export async function GET(request: Request, { params }: ProcessingDetailRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  if ([...new URL(request.url).searchParams.keys()].length > 0) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid processing detail parameters.")
    );
  }

  const { processingCode } = await params;
  const parsedCode = PROCESSING_CODE.safeParse(processingCode);
  if (!(parsedCode.success && Number.isSafeInteger(parsedCode.data))) {
    return noStore(notFoundError());
  }
  const processingNumber = parsedCode.data;

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_processing_detail", {
      p_processing_number: processingNumber,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/processing/detail/[processingCode]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The processing job could not be loaded.", 500)
    );
  }
  // The RPC answers null for an unknown entry rather than raising.
  if (data === null) return noStore(notFoundError());

  const detail = detailSchema.safeParse(data);
  if (!detail.success) {
    logDatabaseError({
      error: { message: "get_processing_detail returned no usable body" },
      method: request.method,
      route: "/api/processing/detail/[processingCode]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The processing job could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse({
      goodCount: detail.data.good_count,
      lines: detail.data.lines.map((line) => ({
        cost: line.cost,
        item: line.item,
        lineKey: line.line_key,
        processedArea: line.processed_area,
        unit: line.unit,
      })),
      machineName: detail.data.machine_name,
      processingCost: detail.data.processing_cost,
      processingNumber: detail.data.processing_number,
      scrappedCount: detail.data.scrapped_count,
      selectedCodes: detail.data.selected_codes,
      slabUins: detail.data.slab_uins,
      sourceJobs: detail.data.source_jobs,
      stage: detail.data.stage,
      startedAt: detail.data.started_at,
    })
  );
}
