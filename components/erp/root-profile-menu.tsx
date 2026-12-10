"use client";

import { LogOutIcon, SettingsIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { UserAvatar } from "@/components/shared/user-avatar";
import { RoleChip } from "@/components/tables/shared/role-chip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { effectiveDisplayName } from "@/lib/profiles/display-name";
import { unsubscribePushDevice } from "@/lib/push/client";
import { clearSessionState } from "@/lib/stores/session-state-store";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { useMyProfile } from "@/queries/profile/use-my-profile";

export function RootProfileMenu() {
  const router = useRouter();
  const [supabase] = useState(createBrowserSupabaseClient);
  const { role } = useRole();
  const userId = useSessionUserId();
  const { data: profile } = useMyProfile();
  const name = effectiveDisplayName(profile?.displayName ?? null, profile?.email ?? null);
  const roleLabel = role === "admin" ? "Admin" : "Employee";
  const signOut = useCallback(async () => {
    // A shared device must stop receiving this administrator's approvals after sign-out.
    if (role === "admin") await unsubscribePushDevice(userId);
    clearSessionState();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }, [role, router, supabase, userId]);
  const openSettings = useCallback(() => router.push("/settings"), [router]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`Profile and workspace settings · ${roleLabel}`}
            className="erp-user-menu-trigger rounded-full"
            size="icon"
            title={roleLabel}
            variant="ghost"
          />
        }
      >
        <UserAvatar name={name} photoUrl={profile?.avatarUrl ?? null} size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="erp-profile-menu w-60" sideOffset={8}>
        {profile ? (
          <>
            <div className="flex min-w-0 items-center gap-2 px-2 py-2">
              <UserAvatar name={name} photoUrl={profile.avatarUrl} />
              <div className="flex min-w-0 flex-col">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 truncate font-medium text-sm">{name}</span>
                  <span className="shrink-0">
                    <RoleChip role={role} />
                  </span>
                </div>
                <span
                  className="truncate text-muted-foreground text-xs"
                  title={profile.email ?? undefined}
                >
                  {profile.email}
                </span>
              </div>
            </div>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={openSettings}>
            <SettingsIcon aria-hidden="true" />
            Settings
          </DropdownMenuItem>
          <DropdownMenuItem onClick={signOut}>
            <LogOutIcon aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
