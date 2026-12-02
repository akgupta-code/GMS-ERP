import { z } from "zod";
import { readRecordTrace } from "@/lib/api/trace-read";
import { TRACE_RECORD_KINDS } from "@/lib/trace/record-kinds";

interface RecordTraceRouteContext {
  params: Promise<{ code: string; kind: string }>;
}

const RECORD_CODE = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9/._-]*$/);

export function GET(request: Request, { params }: RecordTraceRouteContext) {
  return readRecordTrace({
    messages: { databaseError: "The trace could not be loaded.", notFound: "Trace not found." },
    parse: async () => {
      if ([...new URL(request.url).searchParams.keys()].length > 0) {
        return { message: "Invalid trace parameters.", ok: false } as const;
      }
      const { code, kind } = await params;
      const parsedKind = z.enum(TRACE_RECORD_KINDS).safeParse(kind);
      const parsedCode = RECORD_CODE.safeParse(code);
      if (!(parsedKind.success && parsedCode.success)) {
        return { message: "Trace not found.", ok: false, status: 404 } as const;
      }
      return { ok: true, value: { code: parsedCode.data, kind: parsedKind.data } } as const;
    },
    request,
    route: "/api/trace/records/[kind]/[code]",
  });
}
