import type { FactorySectionId } from "@/lib/factory/data";
import {
  dimensionText,
  type FactoryLine,
  money,
  numberValue,
  receivedDimensionsText,
  receivedVolumeText,
} from "@/lib/factory/factory-operations";
import { stockRate } from "@/lib/masters/master-costs";
import type { MasterData } from "@/lib/masters/master-data";
import type { AccessRole } from "@/lib/shell/access";

export function describeOperationLine(
  section: FactorySectionId,
  line: FactoryLine,
  role: AccessRole,
  data: MasterData
) {
  if (section === "pieces") {
    return dimensionText(line.values);
  }
  if (section === "receiving") {
    return `${receivedDimensionsText(line)} · ${receivedVolumeText(line)}`;
  }
  if (section === "sales") {
    return `Actual ${Number(line.values.actual).toFixed(2)} / billed ${Number(line.values.billed).toFixed(2)} sq. ft.`;
  }
  const item = stockRate(line, data);
  if (role === "employee") {
    return `${line.labels?.item ?? ""} · ${line.values.processedArea} ${item.unit} processed`;
  }
  return `${line.labels?.item ?? ""} · ${line.values.processedArea} ${item.unit} × ${money(item.rate, 2)} / ${item.unit} = ${money(numberValue(line.values, "processedArea") * item.rate, 2)}`;
}
