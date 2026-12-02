import { z } from "zod";
import { readRecordTrace } from "@/lib/api/trace-read";

interface BlockTraceRouteContext {
  params: Promise<{ blockCode: string }>;
}

const BLOCK_CODE = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/);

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
      const parsed = BLOCK_CODE.safeParse(blockCode);
      return parsed.success
        ? ({ ok: true, value: { code: parsed.data, kind: "block" } } as const)
        : ({ message: "Block not found.", ok: false, status: 404 } as const);
    },
    request,
    route: "/api/trace/blocks/[blockCode]",
  });
}
