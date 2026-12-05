"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { MembershipRole } from "@/types/membership";

interface RoleContextValue {
  /** False while `role` is a placeholder the server's answer has not replaced yet. */
  resolved: boolean;
  role: MembershipRole;
}

const RoleContext = createContext<RoleContextValue | null>(null);

interface RoleProviderProps {
  children: ReactNode;
  resolved?: boolean;
  role: MembershipRole;
}

export function RoleProvider({ children, resolved = true, role }: RoleProviderProps) {
  return <RoleContext value={{ resolved, role }}>{children}</RoleContext>;
}

export function useRole(): RoleContextValue {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error("useRole must be used within RoleProvider.");
  }
  return context;
}
