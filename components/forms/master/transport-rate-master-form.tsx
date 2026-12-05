"use client";

import { RatedMasterForm } from "@/components/forms/master/rated-master-form";
import type { MasterFormInput } from "@/types/master-form";

interface TransportRateMasterFormProps extends Omit<MasterFormInput, "category"> {}

/** The transport rate sheet: the rated master pattern, keyed by its carrier and quarry pair. */
export function TransportRateMasterForm(props: TransportRateMasterFormProps) {
  return <RatedMasterForm {...props} category="transport" />;
}
