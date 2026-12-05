"use client";

import { RatedMasterForm } from "@/components/forms/master/rated-master-form";
import type { MasterFormInput } from "@/types/master-form";

interface DressingMachineMasterFormProps extends Omit<MasterFormInput, "category"> {}

/** The dressing machine sheet: the rated master pattern, with its cost per cut. */
export function DressingMachineMasterForm(props: DressingMachineMasterFormProps) {
  return <RatedMasterForm {...props} category="dressing" />;
}
