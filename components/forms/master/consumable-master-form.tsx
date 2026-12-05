"use client";

import { RatedMasterForm } from "@/components/forms/master/rated-master-form";
import type { MasterFormInput } from "@/types/master-form";

interface ConsumableMasterFormProps extends Omit<MasterFormInput, "category"> {}

/** The consumable sheet: the rated master pattern for the stock category. */
export function ConsumableMasterForm(props: ConsumableMasterFormProps) {
  return <RatedMasterForm {...props} category="stock" />;
}
