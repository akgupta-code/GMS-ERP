import { readRecordTrace } from "@/lib/api/trace-read";
import { traceRecordCodeSchema } from "@/lib/validations/trace-code";

interface LotTraceRouteContext {
  params: Promise<{ lotCode: string }>;
}

export function GET(request: Request, { params }: LotTraceRouteContext) {
  return readRecordTrace({
    messages: { databaseError: "The lot trace could not be loaded.", notFound: "Lot not found." },
    parse: async () => {
      if ([...new URL(request.url).searchParams.keys()].length > 0) {
        return { message: "Invalid lot trace parameters.", ok: false } as const;
      }
      const { lotCode } = await params;
      const parsed = traceRecordCodeSchema.safeParse(lotCode);
      return parsed.success
        ? ({ ok: true, value: { code: parsed.data, kind: "lot" } } as const)
        : ({ message: "Lot not found.", ok: false, status: 404 } as const);
    },
    request,
    route: "/api/trace/lots/[lotCode]",
  });
}
