"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { MembershipRole } from "@/types/membership";

interface RoleContextValue {
  role: MembershipRole;
}

const RoleContext = createContext<RoleContextValue | null>(null);

interface RoleProviderProps {
  children: ReactNode;
  role: MembershipRole;
}

export function RoleProvider({ children, role }: RoleProviderProps) {
  return <RoleContext value={{ role }}>{children}</RoleContext>;
}

export function useRole(): RoleContextValue {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error("useRole must be used within RoleProvider.");
  }
  return context;
}
