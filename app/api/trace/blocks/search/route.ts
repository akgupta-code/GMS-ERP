import { z } from "zod";
import { optionPage, parseOptionQuery } from "@/lib/api/option-query";
import { readTrace } from "@/lib/api/trace-read";
import { traceBlockOptionSchema } from "@/lib/validations/trace";

export function GET(request: Request) {
  return readTrace({
    databaseErrorMessage: "The blocks could not be loaded.",
    parse: () => {
      const option = parseOptionQuery(new URL(request.url).searchParams);
      return option === null
        ? ({ message: "Invalid block search parameters.", ok: false } as const)
        : ({ ok: true, value: option } as const);
    },
    read: (supabase, option) =>
      supabase.rpc("search_trace_blocks", {
        p_limit: option.pageSize,
        p_offset: (option.page - 1) * option.pageSize,
        p_query: option.search,
      }),
    request,
    route: "/api/trace/blocks/search",
    schema: z.array(traceBlockOptionSchema),
    success: (rows) =>
      optionPage(
        rows.map((row) => ({
          blockCode: row.block_code,
          colour: row.colour,
          purchaseNumber: row.purchase_number,
          quarry: row.quarry,
        })),
        rows[0]?.total_count ?? 0
      ),
  });
}
