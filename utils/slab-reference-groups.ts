import { formatSlabSerials, getSlabSerial } from "@/lib/factory/slab-quick-selection";

export function groupSlabReferences(ids: string[]) {
  const groups = new Map<string, string[]>();
  for (const id of ids) {
    const source = getSlabSerial(id) === null ? "" : id.slice(0, id.lastIndexOf("-S"));
    const members = groups.get(source) ?? [];
    members.push(id);
    groups.set(source, members);
  }
  return [...groups].map(([source, members]) => ({ serials: formatSlabSerials(members), source }));
}
