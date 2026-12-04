"use client";

import { ModuleCard } from "@/components/shared/module-card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import type { PushPermissionState } from "@/lib/push/client";

const STATE_MESSAGES: Partial<Record<PushPermissionState, string>> = {
  denied: "Notifications are blocked for this site in your browser settings.",
  "needs-install": "Add Granite ERP to your home screen to turn on notifications.",
  unsupported: "This browser doesn't support notifications.",
};

interface AlertSwitchRowProps {
  checked: boolean;
  disabled: boolean;
  id: string;
  label: string;
  onCheckedChange: (next: boolean) => void;
}

function AlertSwitchRow({ checked, disabled, id, label, onCheckedChange }: AlertSwitchRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label className="font-normal text-muted-foreground text-sm" htmlFor={id}>
        {label}
      </Label>
      <Switch
        aria-label={label}
        checked={checked}
        disabled={disabled}
        id={id}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}

/** This device's approval-request and day book switches. Each is independent of the other. */
export function PushNotificationsSettings() {
  const {
    approvalEnabled,
    daybookEnabled,
    error,
    pending,
    ready,
    state,
    toggleApproval,
    toggleDaybook,
  } = usePushNotifications();
  // A device that cannot receive notifications at all shows both switches as unavailable.
  const disabled = !ready || pending || (state !== "on" && state !== "off");
  const message = STATE_MESSAGES[state];

  return (
    <ModuleCard title="Notifications">
      <AlertSwitchRow
        checked={approvalEnabled}
        disabled={disabled}
        id="approval-requests"
        label="Approval requests"
        onCheckedChange={toggleApproval}
      />
      <AlertSwitchRow
        checked={daybookEnabled}
        disabled={disabled}
        id="daybook-alerts"
        label="Day book alerts"
        onCheckedChange={toggleDaybook}
      />
      {message ? <p className="text-muted-foreground text-sm">{message}</p> : null}
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
    </ModuleCard>
  );
}
