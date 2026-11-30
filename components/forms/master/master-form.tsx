import { CustomerRecordForm } from "@/components/forms/main/customer-record-form";
import { CarrierMasterForm } from "@/components/forms/master/carrier-master-form";
import { ConsumableMasterForm } from "@/components/forms/master/consumable-master-form";
import { DressingMachineMasterForm } from "@/components/forms/master/dressing-machine-master-form";
import { ProcessingLineMasterForm } from "@/components/forms/master/processing-line-master-form";
import { QuarryMasterForm } from "@/components/forms/master/quarry-master-form";
import { SawingMachineMasterForm } from "@/components/forms/master/sawing-machine-master-form";
import { TransportRateMasterForm } from "@/components/forms/master/transport-rate-master-form";
import type { MasterFormInput } from "@/types/master-form";

interface MasterFormProps extends MasterFormInput {}

// Dispatch only: each category form owns its fields, markup, draft and submission.
export function MasterForm(props: MasterFormProps) {
  switch (props.category) {
    case "carriers":
      return <CarrierMasterForm {...props} />;
    case "customers":
      return <CustomerRecordForm {...props} />;
    case "dressing":
      return <DressingMachineMasterForm {...props} />;
    case "processing":
      return <ProcessingLineMasterForm {...props} />;
    case "quarries":
      return <QuarryMasterForm {...props} />;
    case "sawing":
      return <SawingMachineMasterForm {...props} />;
    case "stock":
      return <ConsumableMasterForm {...props} />;
    case "transport":
      return <TransportRateMasterForm {...props} />;
    default:
      return null;
  }
}
