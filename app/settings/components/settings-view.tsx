"use client";

import { PlusIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { TeamAccessPanel } from "@/app/settings/team/components/team-access-panel";
import { MfaSettingsForm } from "@/components/forms/mfa-settings-form";
import { PasswordChangeForm } from "@/components/forms/password-change-form";
import { PushNotificationsSettings } from "@/components/forms/push-notifications-settings";
import { CreateInviteDialog } from "@/components/modals/create-invite-dialog";
import { ModuleCard } from "@/components/shared/module-card";
import { RoleChip } from "@/components/tables/shared/role-chip";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { env } from "@/env";
import { useSessionState } from "@/hooks/use-session-state";
import { adminSettingsTabSchema, employeeSettingsTabSchema } from "@/lib/validations/session-state";
import type { MembershipRole } from "@/types/membership";

interface SettingsViewProps {
  currentUserId: string;
  email: string | null;
  hasTotp: boolean;
  role: MembershipRole;
}

export function SettingsView({ currentUserId, email, hasTotp, role }: SettingsViewProps) {
  const [creatingInvite, setCreatingInvite] = useState(false);
  const openInvite = useCallback(() => setCreatingInvite(true), []);
  // A tab the role may not open (people and invites are admin-only) reads as the profile tab.
  const tabSchema = role === "admin" ? adminSettingsTabSchema : employeeSettingsTabSchema;
  const [tab, setTab] = useSessionState(SESSION_STATE_KEYS.settingsTab, tabSchema, "profile");
  const changeTab = useCallback(
    (value: unknown) => {
      const parsed = tabSchema.safeParse(value);
      if (parsed.success) setTab(parsed.data);
    },
    [setTab, tabSchema]
  );

  return (
    <Tabs className="w-full max-w-4xl gap-6" onValueChange={changeTab} value={tab}>
      <TabsList aria-label="Settings sections" className="erp-settings-tabs">
        <TabsTrigger value="profile">My profile</TabsTrigger>
        {role === "admin" && <TabsTrigger value="people">People</TabsTrigger>}
        {role === "admin" && <TabsTrigger value="invites">Invite links</TabsTrigger>}
      </TabsList>
      <TabsContent keepMounted value="profile">
        {/* While the authenticator flow is open the security card is the tallest, so the
            account card keeps its own height instead of stretching to match it. */}
        <div className="grid gap-4 has-[form]:items-start sm:grid-cols-2">
          <ModuleCard status={<RoleChip role={role} />} title="Account">
            <dl className="flex min-w-0 flex-col gap-1">
              <dt className="text-muted-foreground text-sm">Email address</dt>
              <dd className="break-all font-medium text-sm">{email ?? "Unavailable"}</dd>
            </dl>
          </ModuleCard>
          <MfaSettingsForm embedded hasTotp={hasTotp} role={role} />
          <ModuleCard title="Password">
            <PasswordChangeForm />
          </ModuleCard>
          {role === "admin" && env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ? (
            <PushNotificationsSettings />
          ) : null}
        </div>
      </TabsContent>
      {role === "admin" && (
        <>
          <TabsContent keepMounted value="people">
            <div className="flex min-w-0 flex-col border bg-card">
              <TeamAccessPanel currentUserId={currentUserId} view="people" />
            </div>
          </TabsContent>
          <TabsContent keepMounted value="invites">
            <div className="flex flex-col gap-4">
              <div className="flex justify-end">
                <Button onClick={openInvite} type="button">
                  <PlusIcon data-icon="inline-start" />
                  Create invite link
                </Button>
              </div>
              <div className="flex min-w-0 flex-col border bg-card">
                <TeamAccessPanel currentUserId={currentUserId} view="invites" />
              </div>
            </div>
            <CreateInviteDialog onOpenChange={setCreatingInvite} open={creatingInvite} />
          </TabsContent>
        </>
      )}
    </Tabs>
  );
}
