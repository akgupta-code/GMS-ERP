import { ShieldCheckIcon, UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ROLE_APPEARANCE = {
  admin: {
    className: "bg-blue-500/10 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300",
    Icon: ShieldCheckIcon,
    label: "Admin",
  },
  employee: {
    className: "bg-muted text-foreground",
    Icon: UserIcon,
    label: "Employee",
  },
} as const;

export type RoleChipRole = keyof typeof ROLE_APPEARANCE;

export function getRoleLabel(role: RoleChipRole): string {
  return ROLE_APPEARANCE[role].label;
}

export function RoleChip({ role }: { role: RoleChipRole }) {
  const { className, Icon, label } = ROLE_APPEARANCE[role];
  return (
    <span
      className={cn("inline-flex h-5 items-center gap-1.5 px-2 font-medium text-xs", className)}
    >
      <Icon aria-hidden="true" className="size-3" />
      {label}
    </span>
  );
}
