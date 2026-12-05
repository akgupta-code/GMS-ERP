import type { FormRouteSearch } from "@/lib/validations/form-route";

/**
 * The id a form route's segment carries. Next passes `useParams` the segment still percent-encoded
 * (`encodeURIComponent` of the decoded value), so an id with `/` arrives as `%2F`. Malformed input is
 * returned as it came.
 */
export function decodeFormRouteId(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export type FormRouteOptions = FormRouteSearch & {
  /** Further query parameters the section's route reads, such as a processing log's block. */
  extra?: Record<string, string>;
} & ({ mode: "new" } | { id: string; mode: "edit" | "dispatch" });

/**
 * The address of a form route under its section: `<section>/new`, `<section>/<id>/edit`, or
 * `<section>/<id>/dispatch`, with the id encoded. `from` and `draft` are added as query parameters
 * when set.
 */
export function getFormRoutePath(sectionPath: string, options: FormRouteOptions): string {
  let base = `${sectionPath}/new`;
  if (options.mode !== "new") {
    base = `${sectionPath}/${encodeURIComponent(options.id)}/${options.mode}`;
  }
  const params = new URLSearchParams();
  if (options.from !== undefined) params.set("from", options.from);
  if (options.draft !== undefined) params.set("draft", options.draft);
  for (const [key, value] of Object.entries(options.extra ?? {})) params.set(key, value);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
