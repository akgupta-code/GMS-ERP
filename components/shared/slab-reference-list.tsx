import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { groupSlabReferences } from "@/utils/slab-reference-groups";

interface SlabReferenceListProps {
  ids: string[];
  label?: string;
}

export function SlabReferenceList({ ids, label = "Slabs" }: SlabReferenceListProps) {
  if (ids.length === 0) return <span className="text-muted-foreground text-xs">None</span>;
  const groups = groupSlabReferences(ids);
  return (
    <details className="min-w-0 text-xs">
      <summary className="cursor-pointer rounded-sm px-2 py-2 font-medium outline-offset-4 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
        {label} · {ids.length}
      </summary>
      <ul className="flex min-w-0 flex-col gap-2 py-2">
        {groups.map(({ source, serials }) => (
          <li className="flex min-w-0 flex-col gap-1" key={source}>
            {source ? <span className="font-medium">{formatFactoryCode(source)}</span> : null}
            <span className="wrap-break-word whitespace-normal text-muted-foreground">
              {source ? "Slabs " : null}
              {serials}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
