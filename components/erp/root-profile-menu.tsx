"use client";

import { UserRoundCogIcon, UserRoundIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { unsubscribePushDevice } from "@/lib/push/client";
import { clearSessionState } from "@/lib/stores/session-state-store";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export function RootProfileMenu() {
  const router = useRouter();
  const [supabase] = useState(createBrowserSupabaseClient);
  const { role } = useRole();
  const userId = useSessionUserId();
  const roleLabel = role === "admin" ? "Admin view" : "Employee view";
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
            className="erp-user-menu-trigger"
            size="icon"
            title={roleLabel}
            variant="ghost"
          />
        }
      >
        <Avatar size="sm">
          <AvatarFallback>
            {role === "admin" ? (
              <UserRoundCogIcon aria-hidden="true" />
            ) : (
              <UserRoundIcon aria-hidden="true" />
            )}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="erp-profile-menu w-44" sideOffset={8}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>{roleLabel}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={openSettings}>Settings</DropdownMenuItem>
          <DropdownMenuItem onClick={signOut}>Sign out</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
