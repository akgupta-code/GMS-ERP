"use client";

import { PlusIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { TeamAccessPanel } from "@/app/settings/team/components/team-access-panel";
import { MfaSettingsForm } from "@/components/forms/mfa-settings-form";
import { PasswordChangeForm } from "@/components/forms/password-change-form";
import { ProfileForm } from "@/components/forms/profile-form";
import { PushNotificationsSettings } from "@/components/forms/push-notifications-settings";
import { CreateInviteDialog } from "@/components/modals/create-invite-dialog";
import { ModuleCard } from "@/components/shared/module-card";
import { SettingsRow } from "@/components/shared/settings-row";
import { RoleChip } from "@/components/tables/shared/role-chip";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { env } from "@/env";
import { useSessionState } from "@/hooks/use-session-state";
import { adminSettingsTabSchema, employeeSettingsTabSchema } from "@/lib/validations/session-state";
import type { MembershipRole } from "@/types/membership";

/** Underline tabs: a 36px trigger, no box, muted until active. The list's 4px bottom padding puts the underline on its border. */
const SETTINGS_TAB_CLASS = "h-9 flex-none px-3 py-0 text-sm text-muted-foreground";

interface SettingsViewProps {
  currentUserId: string;
  email: string | null;
  hasTotp: boolean;
  role: MembershipRole;
}

export function SettingsView({ currentUserId, email, hasTotp, role }: SettingsViewProps) {
  const [creatingInvite, setCreatingInvite] = useState(false);
  const openInvite = useCallback(() => setCreatingInvite(true), []);
  const [changingPassword, setChangingPassword] = useState(false);
  const openPasswordChange = useCallback(() => setChangingPassword(true), []);
  const closePasswordChange = useCallback(() => setChangingPassword(false), []);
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
    <Tabs className="w-full max-w-3xl gap-6" onValueChange={changeTab} value={tab}>
      <TabsList
        aria-label="Settings sections"
        className="erp-settings-tabs w-full justify-start border-b p-0 pb-1 group-data-horizontal/tabs:h-auto"
        variant="line"
      >
        <TabsTrigger className={SETTINGS_TAB_CLASS} value="profile">
          My profile
        </TabsTrigger>
        {role === "admin" && (
          <TabsTrigger className={SETTINGS_TAB_CLASS} value="people">
            People
          </TabsTrigger>
        )}
        {role === "admin" && (
          <TabsTrigger className={SETTINGS_TAB_CLASS} value="invites">
            Invite links
          </TabsTrigger>
        )}
      </TabsList>
      <TabsContent keepMounted value="profile">
        <div className="flex w-full flex-col gap-4">
          <ModuleCard title="Profile">
            <ProfileForm />
          </ModuleCard>
          <ModuleCard title="Sign-in & security">
            <SettingsRow label="Email">{email ?? "Unavailable"}</SettingsRow>
            <SettingsRow label="Role">
              <RoleChip role={role} />
            </SettingsRow>
            <MfaSettingsForm embedded hasTotp={hasTotp} role={role} />
            <SettingsRow
              action={
                changingPassword ? null : (
                  <Button onClick={openPasswordChange} size="sm" type="button" variant="outline">
                    Change
                  </Button>
                )
              }
              label="Password"
            >
              <span>••••••••</span>
            </SettingsRow>
            {changingPassword ? (
              <div className="border bg-muted/30 p-4">
                <PasswordChangeForm onCancel={closePasswordChange} />
              </div>
            ) : null}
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
