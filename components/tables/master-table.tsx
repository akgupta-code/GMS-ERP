import { useSessionUserId } from "@/components/providers/session-user-provider";
import { CarrierMasterTable } from "@/components/tables/carrier-master-table";
import { ConsumableMasterTable } from "@/components/tables/consumable-master-table";
import { CustomerMasterTable } from "@/components/tables/customer-master-table";
import { DressingMachineMasterTable } from "@/components/tables/dressing-machine-master-table";
import { ProcessingLineMasterTable } from "@/components/tables/processing-line-master-table";
import { QuarryMasterTable } from "@/components/tables/quarry-master-table";
import { SawingMachineMasterTable } from "@/components/tables/sawing-machine-master-table";
import { TransportRateMasterTable } from "@/components/tables/transport-rate-master-table";
import type { MasterCategory } from "@/lib/masters/master-data";
import { useUpcomingMasterRates } from "@/queries/master-rates/use-upcoming-master-rates";
import type { MasterTableInput } from "@/types/master-table";

interface MasterTableProps extends MasterTableInput {
  category: MasterCategory;
}

// Dispatch only; each category owns its desktop and mobile layout. The rows carry their next
// scheduled rate here, so every category's rate cell shows the same marker.
export function MasterTable(props: MasterTableProps) {
  const userId = useSessionUserId();
  const visible = useUpcomingMasterRates(userId, props.category, props.visible);
  const rows = { ...props, visible };
  switch (rows.category) {
    case "carriers":
      return <CarrierMasterTable {...rows} />;
    case "customers":
      return <CustomerMasterTable {...rows} />;
    case "dressing":
      return <DressingMachineMasterTable {...rows} />;
    case "processing":
      return <ProcessingLineMasterTable {...rows} />;
    case "quarries":
      return <QuarryMasterTable {...rows} />;
    case "sawing":
      return <SawingMachineMasterTable {...rows} />;
    case "stock":
      return <ConsumableMasterTable {...rows} />;
    case "transport":
      return <TransportRateMasterTable {...rows} />;
    default:
      return null;
  }
}
