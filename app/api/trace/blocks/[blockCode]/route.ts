import { readRecordTrace } from "@/lib/api/trace-read";
import { traceRecordCodeSchema } from "@/lib/validations/trace-code";

interface BlockTraceRouteContext {
  params: Promise<{ blockCode: string }>;
}

export function GET(request: Request, { params }: BlockTraceRouteContext) {
  return readRecordTrace({
    messages: {
      databaseError: "The block trace could not be loaded.",
      notFound: "Block not found.",
    },
    parse: async () => {
      if ([...new URL(request.url).searchParams.keys()].length > 0) {
        return { message: "Invalid block trace parameters.", ok: false } as const;
      }
      const { blockCode } = await params;
      const parsed = traceRecordCodeSchema.safeParse(blockCode);
      return parsed.success
        ? ({ ok: true, value: { code: parsed.data, kind: "block" } } as const)
        : ({ message: "Block not found.", ok: false, status: 404 } as const);
    },
    request,
    route: "/api/trace/blocks/[blockCode]",
  });
}
