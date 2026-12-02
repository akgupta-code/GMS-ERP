import { z } from "zod";
import { readRecordTrace } from "@/lib/api/trace-read";

interface LotTraceRouteContext {
  params: Promise<{ lotCode: string }>;
}

const LOT_CODE = z
  .string()
  .max(200)
  .regex(/^(?:LOT-)?[0-9]+$/i);

export function GET(request: Request, { params }: LotTraceRouteContext) {
  return readRecordTrace({
    messages: { databaseError: "The lot trace could not be loaded.", notFound: "Lot not found." },
    parse: async () => {
      if ([...new URL(request.url).searchParams.keys()].length > 0) {
        return { message: "Invalid lot trace parameters.", ok: false } as const;
      }
      const { lotCode } = await params;
      const parsed = LOT_CODE.safeParse(lotCode);
      return parsed.success
        ? ({ ok: true, value: { code: parsed.data, kind: "lot" } } as const)
        : ({ message: "Lot not found.", ok: false, status: 404 } as const);
    },
    request,
    route: "/api/trace/lots/[lotCode]",
  });
}
