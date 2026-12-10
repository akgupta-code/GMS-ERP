import type { ReactNode } from "react";

interface SettingsRowProps {
  /** An optional action, such as a button, shown straight after the value. */
  action?: ReactNode;
  children: ReactNode;
  label: string;
}

/**
 * One fact or action in a settings card: its label, then its value, then an optional action beside the value.
 * Below `sm` the label stacks above the value.
 */
export function SettingsRow({ action, children, label }: SettingsRowProps) {
  return (
    <dl className="flex min-h-10 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
      <dt className="text-xs leading-snug sm:w-44 sm:shrink-0">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-3 break-all font-medium text-sm">
        {children}
        {action}
      </dd>
    </dl>
  );
}
