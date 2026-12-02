import { z } from "zod";
import { readTrace } from "@/lib/api/trace-read";
import { traceGraphSchema } from "@/lib/validations/trace";

interface BlockTraceRouteContext {
  params: Promise<{ blockCode: string }>;
}

const BLOCK_CODE = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/);

export function GET(request: Request, { params }: BlockTraceRouteContext) {
  return readTrace({
    databaseErrorMessage: "The block trace could not be loaded.",
    notFoundMessage: "Block not found.",
    parse: async () => {
      if ([...new URL(request.url).searchParams.keys()].length > 0) {
        return { message: "Invalid block trace parameters.", ok: false } as const;
      }
      const { blockCode } = await params;
      const parsed = BLOCK_CODE.safeParse(blockCode);
      return parsed.success
        ? ({ ok: true, value: parsed.data } as const)
        : ({ message: "Block not found.", ok: false, status: 404 } as const);
    },
    read: (supabase, code) => supabase.rpc("get_block_trace", { p_block_code: code }),
    request,
    route: "/api/trace/blocks/[blockCode]",
    schema: traceGraphSchema,
  });
}
