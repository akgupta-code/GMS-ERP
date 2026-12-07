import type { FactorySectionId } from "@/lib/factory/data";
import {
  dimensionText,
  type FactoryLine,
  numberValue,
  receivedDimensionsText,
  receivedVolumeText,
} from "@/lib/factory/factory-operations";
import { stockRate } from "@/lib/masters/master-costs";
import type { MasterData } from "@/lib/masters/master-data";
import type { AccessRole } from "@/lib/shell/access";
import { dropZeroFraction } from "@/utils/format-decimal";
import { formatAmount, formatCost } from "@/utils/format-money";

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
    return `Actual ${dropZeroFraction(Number(line.values.actual).toFixed(2))} / billed ${dropZeroFraction(Number(line.values.billed).toFixed(2))} sq. ft.`;
  }
  const item = stockRate(line, data);
  if (role === "employee") {
    return `${line.labels?.item ?? ""} · ${line.values.processedArea} ${item.unit} processed`;
  }
  return `${line.labels?.item ?? ""} · ${line.values.processedArea} ${item.unit} × ${formatAmount(item.rate)} / ${item.unit} = ${formatCost(numberValue(line.values, "processedArea") * item.rate)}`;
}
