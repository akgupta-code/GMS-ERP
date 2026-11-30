"use client";

import { LockKeyholeIcon } from "lucide-react";
import type { ComponentType } from "react";
import { CarrierCategoryView } from "@/components/admin/carrier-category-view";
import { ContractorManager } from "@/components/admin/contractor-manager";
import { CustomerCategoryView } from "@/components/admin/customer-category-view";
import { DressingCategoryView } from "@/components/admin/dressing-category-view";
import { MasterCategoryView } from "@/components/admin/master-category-view";
import { MasterDataDirectory } from "@/components/admin/master-data-directory";
import { ProcessingCategoryView } from "@/components/admin/processing-category-view";
import { QuarryCategoryView } from "@/components/admin/quarry-category-view";
import { SawingCategoryView } from "@/components/admin/sawing-category-view";
import { StockCategoryView } from "@/components/admin/stock-category-view";
import { TransportCategoryView } from "@/components/admin/transport-category-view";
import { useRole } from "@/components/providers/role-provider";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { MasterCategory } from "@/lib/masters/master-data";

/** Categories whose master page reads one server page at a time. */
const PAGED_CATEGORY_VIEWS: Partial<
  Record<MasterCategory, ComponentType<{ records: FactoryRecords }>>
> = {
  carriers: CarrierCategoryView,
  customers: CustomerCategoryView,
  dressing: DressingCategoryView,
  processing: ProcessingCategoryView,
  quarries: QuarryCategoryView,
  sawing: SawingCategoryView,
  stock: StockCategoryView,
  transport: TransportCategoryView,
};

export function MasterDataManager({
  category,
  records,
  masterBasePath,
}: {
  category: MasterCategory | null;
  records: FactoryRecords;
  masterBasePath?: string;
}) {
  const { role } = useRole();
  if (role !== "admin") {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LockKeyholeIcon />
          </EmptyMedia>
          <EmptyTitle>Admin access required</EmptyTitle>
          <EmptyDescription>
            Master data is maintained by admins. Use the factory sections to create operational
            entries.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  if (category) {
    if (category === "contractors") {
      return <ContractorManager />;
    }
    const PagedView = PAGED_CATEGORY_VIEWS[category];
    if (PagedView) {
      return <PagedView records={records} />;
    }
    return <MasterCategoryView category={category} records={records} />;
  }
  return (
    <section aria-label="Master data" className="flex min-h-0 min-w-0 flex-1 flex-col gap-5">
      <div className="erp-records-heading flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="sr-only flex items-center gap-3 md:not-sr-only">
          <h1 className="font-heading font-semibold text-3xl tracking-tight">Master Data</h1>
          <Badge variant="outline">Admin only</Badge>
        </div>
      </div>
      <MasterDataDirectory masterBasePath={masterBasePath} records={records} />
    </section>
  );
}
