import {
  CheckIcon,
  Clock3Icon,
  LayersIcon,
  PackageCheckIcon,
  PackageOpenIcon,
  RecycleIcon,
} from "lucide-react";

export const RECORD_STATUS_APPEARANCE = {
  Available: { icon: PackageOpenIcon, variant: "default" },
  "Awaiting approval": { icon: Clock3Icon, variant: "outline" },
  Booked: { icon: Clock3Icon, variant: "secondary" },
  Cancelled: { icon: RecycleIcon, variant: "destructive" },
  Complete: { icon: CheckIcon, variant: "outline" },
  Dispatched: { icon: CheckIcon, variant: "outline" },
  Empty: { icon: PackageOpenIcon, variant: "outline" },
  "In lot": { icon: LayersIcon, variant: "secondary" },
  "In progress": { icon: Clock3Icon, variant: "default" },
  Marked: { icon: Clock3Icon, variant: "secondary" },
  "Partially dispatched": { icon: PackageCheckIcon, variant: "secondary" },
  Processing: { icon: Clock3Icon, variant: "default" },
  Queued: { icon: Clock3Icon, variant: "secondary" },
  Received: { icon: PackageCheckIcon, variant: "default" },
  Reserved: { icon: Clock3Icon, variant: "secondary" },
  Scrapped: { icon: RecycleIcon, variant: "destructive" },
  Sold: { icon: CheckIcon, variant: "outline" },
} as const;
