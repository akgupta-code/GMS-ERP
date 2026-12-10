import { z } from "zod";
import { readTrace } from "@/lib/api/trace-read";
import { traceQuarryFlowSchema } from "@/lib/validations/trace";

const DATE_VALUE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

interface QuarryFlowParams {
  from: string | null;
  quarry: string | null;
  to: string | null;
}

/** `undefined` is invalid; `null` is absent. */
function parseDate(text: string | null): string | null | undefined {
  if (text === null) return null;
  return DATE_VALUE_PATTERN.test(text) && z.iso.date().safeParse(text).success ? text : undefined;
}

/** Only `quarry`, `from` and `to`, each at most once; a reversed range is invalid. */
function parseParams(params: URLSearchParams): QuarryFlowParams | null {
  for (const key of params.keys()) {
    if ((key !== "quarry" && key !== "from" && key !== "to") || params.getAll(key).length > 1) {
      return null;
    }
  }
  const quarry = params.get("quarry");
  const from = parseDate(params.get("from"));
  const to = parseDate(params.get("to"));
  if (from === undefined || to === undefined) return null;
  if (quarry !== null && !z.uuid().safeParse(quarry).success) return null;
  if (from !== null && to !== null && from > to) return null;
  return { from, quarry, to };
}

export function GET(request: Request) {
  return readTrace({
    databaseErrorMessage: "The quarry flow could not be loaded.",
    parse: () => {
      const parsed = parseParams(new URL(request.url).searchParams);
      return parsed === null
        ? ({ message: "Invalid quarry flow parameters.", ok: false } as const)
        : ({ ok: true, value: parsed } as const);
    },
    read: (supabase, params) =>
      supabase.rpc("get_quarry_flow", {
        p_from: params.from,
        p_quarry_id: params.quarry,
        p_to: params.to,
      }),
    request,
    route: "/api/trace/quarry",
    schema: traceQuarryFlowSchema,
    success: (data) => ({
      blocks: data.blocks?.map((block) => ({
        code: block.code,
        dressedM3: block.dressed_m3,
        quarry: block.quarry,
        receivedM3: block.received_m3,
        slabsM3: block.slabs_m3,
        soldSqft: block.sold_sqft,
        status: block.status,
        yieldPct: block.yield_pct,
      })),
      flow: {
        links: data.flow.links,
        nodes: data.flow.nodes.map((node) => ({
          areaSqft: node.area_sqft,
          id: node.id,
          label: node.label,
          slabs: node.slabs,
          value: node.value,
        })),
      },
      metrics: {
        blocks: data.metrics.blocks,
        receivedM3: data.metrics.received_m3,
        slabsM3: data.metrics.slabs_m3,
        slabsSqft: data.metrics.slabs_sqft,
        soldSqft: data.metrics.sold_sqft,
      },
      quarry: data.quarry,
    }),
  });
}
