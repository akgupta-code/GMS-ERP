import { z } from "zod";
import { returnPathSchema, traceReturnPathSchema } from "@/lib/validations/workspace-entry";

/** A saved draft's id, as the form-draft store keeps it. An empty or overlong value is dropped. */
const draftParamSchema = z.string().min(1).max(200).optional().catch(undefined);

/** A create route's search params: the page it returns to, and the draft it resumes. */
const formRouteCreateSchema = z.object({ draft: draftParamSchema, from: returnPathSchema });

/** An edit route's search params. Its return page is the trace only, as for a workspace edit entry. */
const formRouteEditSchema = z.object({ draft: draftParamSchema, from: traceReturnPathSchema });

export interface FormRouteSearch {
  draft?: string;
  from?: string;
}

/** Reads a form route's search params; an invalid value is dropped, never rejected. */
export function parseFormRouteSearch(mode: "new" | "edit", query: string): FormRouteSearch {
  const schema = mode === "new" ? formRouteCreateSchema : formRouteEditSchema;
  const parsed = schema.safeParse(Object.fromEntries(new URLSearchParams(query)));
  return parsed.success ? parsed.data : {};
}
