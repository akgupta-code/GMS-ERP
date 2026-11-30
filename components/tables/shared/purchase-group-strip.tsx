import type { MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  getPurchaseGroupLabel,
  type PurchaseRecordGroup,
} from "@/lib/factory/purchase-record-groups";
import { pluralize } from "@/utils/pluralize";

export function PurchaseGroupStrip({
  group,
  isActive,
  onToggle,
}: {
  group: PurchaseRecordGroup;
  isActive: boolean;
  onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const countLabel = pluralize(group.totalCount, "block");
  const visibleCountLabel =
    group.records.length < group.totalCount
      ? `${group.records.length} of ${countLabel} shown`
      : countLabel;
  const description = `${getPurchaseGroupLabel(group)} · ${visibleCountLabel}`;

  return (
    <Button
      aria-pressed={isActive}
      className="group absolute inset-0 flex h-full w-full cursor-pointer select-none items-center justify-center overflow-hidden border-0 p-0 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 aria-pressed:shadow-[inset_2px_0_0_var(--primary)]"
      data-purchase={group.id}
      onClick={onToggle}
      title={description}
      type="button"
      variant="ghost"
    >
      <span className="sr-only">Highlight {description}</span>
      <span
        aria-hidden="true"
        className="max-h-[calc(100%_-_12px)] rotate-180 overflow-hidden text-ellipsis whitespace-nowrap font-medium text-[10px] text-muted-foreground tabular-nums leading-[14px] [writing-mode:vertical-rl] group-hover:text-foreground group-focus-visible:text-foreground max-md:text-xs"
      >
        {group.purchaseId ?? "—"}
      </span>
    </Button>
  );
}
