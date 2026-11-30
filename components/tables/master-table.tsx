import { CarrierMasterTable } from "@/components/tables/carrier-master-table";
import { ConsumableMasterTable } from "@/components/tables/consumable-master-table";
import { CustomerMasterTable } from "@/components/tables/customer-master-table";
import { DressingMachineMasterTable } from "@/components/tables/dressing-machine-master-table";
import { ProcessingLineMasterTable } from "@/components/tables/processing-line-master-table";
import { QuarryMasterTable } from "@/components/tables/quarry-master-table";
import { SawingMachineMasterTable } from "@/components/tables/sawing-machine-master-table";
import { TransportRateMasterTable } from "@/components/tables/transport-rate-master-table";
import type { MasterCategory } from "@/lib/masters/master-data";
import type { MasterTableInput } from "@/types/master-table";

interface MasterTableProps extends MasterTableInput {
  category: MasterCategory;
}

// Dispatch only; each category owns its desktop and mobile layout.
export function MasterTable(props: MasterTableProps) {
  switch (props.category) {
    case "carriers":
      return <CarrierMasterTable {...props} />;
    case "customers":
      return <CustomerMasterTable {...props} />;
    case "dressing":
      return <DressingMachineMasterTable {...props} />;
    case "processing":
      return <ProcessingLineMasterTable {...props} />;
    case "quarries":
      return <QuarryMasterTable {...props} />;
    case "sawing":
      return <SawingMachineMasterTable {...props} />;
    case "stock":
      return <ConsumableMasterTable {...props} />;
    case "transport":
      return <TransportRateMasterTable {...props} />;
    default:
      return null;
  }
}
