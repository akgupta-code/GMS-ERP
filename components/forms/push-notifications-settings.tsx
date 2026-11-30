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

/** The administrator's approval-notification switch for this device. */
export function PushNotificationsSettings() {
  const { enabled, error, pending, ready, state, toggle } = usePushNotifications();
  const disabled = !ready || pending || (state !== "on" && state !== "off");
  const message = STATE_MESSAGES[state];

  return (
    <ModuleCard title="Notifications">
      <div className="flex items-center justify-between gap-3">
        <Label className="font-normal text-muted-foreground text-sm" htmlFor="approval-requests">
          Approval requests
        </Label>
        <Switch
          aria-label="Approval requests"
          checked={enabled}
          disabled={disabled}
          id="approval-requests"
          onCheckedChange={toggle}
        />
      </div>
      {message ? <p className="text-muted-foreground text-sm">{message}</p> : null}
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
    </ModuleCard>
  );
}
