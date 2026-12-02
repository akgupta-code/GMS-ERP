import { z } from "zod";
import { readTrace } from "@/lib/api/trace-read";
import { traceGraphSchema } from "@/lib/validations/trace";

interface LotTraceRouteContext {
  params: Promise<{ lotCode: string }>;
}

const LOT_CODE = z
  .string()
  .max(200)
  .regex(/^(?:LOT-)?[0-9]+$/i);

export function GET(request: Request, { params }: LotTraceRouteContext) {
  return readTrace({
    databaseErrorMessage: "The lot trace could not be loaded.",
    notFoundMessage: "Lot not found.",
    parse: async () => {
      if ([...new URL(request.url).searchParams.keys()].length > 0) {
        return { message: "Invalid lot trace parameters.", ok: false } as const;
      }
      const { lotCode } = await params;
      const parsed = LOT_CODE.safeParse(lotCode);
      return parsed.success
        ? ({ ok: true, value: parsed.data } as const)
        : ({ message: "Lot not found.", ok: false, status: 404 } as const);
    },
    read: (supabase, code) => supabase.rpc("get_lot_trace", { p_lot_code: code }),
    request,
    route: "/api/trace/lots/[lotCode]",
    schema: traceGraphSchema,
  });
}
