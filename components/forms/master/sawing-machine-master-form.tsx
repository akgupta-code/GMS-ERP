"use client";

import { RatedMasterForm } from "@/components/forms/master/rated-master-form";
import type { MasterFormInput } from "@/types/master-form";

interface SawingMachineMasterFormProps extends Omit<MasterFormInput, "category"> {}

/** The sawing machine sheet: the rated master pattern, with its cost per sq. ft. */
export function SawingMachineMasterForm(props: SawingMachineMasterFormProps) {
  return <RatedMasterForm {...props} category="sawing" />;
}
