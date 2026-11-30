"use client";

import { InventoryLotSummary } from "@/components/forms/parts/inventory-lot-summary";
import { useMasterData } from "@/components/providers/master-data-provider";
import { SummaryValues } from "@/components/shared/summary-values";
import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import { type AccessRole, getSectionSummary } from "@/lib/shell/access";
import { getOperationSummaryGroups } from "@/utils/operation-summary-groups";

interface OperationSummaryProps {
  draft: FactoryDraft;
  onSetQuotedPrice?: () => void;
  records: FactoryRecords;
  role: AccessRole;
  section: FactorySectionId;
}

export function OperationSummary({
  draft,
  onSetQuotedPrice,
  records,
  role,
  section,
}: OperationSummaryProps) {
  const { data: master } = useMasterData();
  if (section === "lots")
    return (
      <InventoryLotSummary
        draft={draft}
        onSetQuotedPrice={onSetQuotedPrice}
        records={records}
        role={role}
      />
    );
  const summary = getSectionSummary(role, section, draft, records, master);
  const groups = getOperationSummaryGroups(section, draft, summary, master);
  return (
    <aside
      aria-label={role === "admin" ? "Calculated operation summary" : "Operational summary"}
      className="flex min-w-0 flex-col gap-5 border bg-card p-5 lg:sticky lg:top-0"
    >
      <h2 className="font-heading font-semibold text-base">
        {role === "admin" ? "Calculated summary" : "Operational summary"}
      </h2>
      {groups.map(({ prominent, rows, title }) => (
        <section key={title}>
          <h3 className="font-semibold text-sm">{title}</h3>
          <SummaryValues prominent={prominent} rows={rows} />
        </section>
      ))}
    </aside>
  );
}
