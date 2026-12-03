import { z } from "zod";
import { optionPage, parseOptionQuery } from "@/lib/api/option-query";
import { readTrace } from "@/lib/api/trace-read";
import { traceLotOptionSchema } from "@/lib/validations/trace";

export function GET(request: Request) {
  return readTrace({
    databaseErrorMessage: "The lots could not be loaded.",
    parse: () => {
      const option = parseOptionQuery(new URL(request.url).searchParams);
      return option === null
        ? ({ message: "Invalid lot search parameters.", ok: false } as const)
        : ({ ok: true, value: option } as const);
    },
    read: (supabase, option) =>
      supabase.rpc("search_trace_lots", {
        p_limit: option.pageSize,
        p_offset: (option.page - 1) * option.pageSize,
        p_query: option.search,
      }),
    request,
    route: "/api/trace/lots/search",
    schema: z.array(traceLotOptionSchema),
    success: (rows) =>
      optionPage(
        rows.map((row) => ({
          lotCode: `LOT-${row.lot_number}`,
          name: row.name,
        })),
        rows[0]?.total_count ?? 0
      ),
  });
}
