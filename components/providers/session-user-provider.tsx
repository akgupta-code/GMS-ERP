"use client";

import { createContext, type ReactNode, useContext } from "react";

const SessionUserContext = createContext<string | null>(null);

/**
 * The signed-in member's id, read from the layout's session. Every API read and write addresses
 * the same account through it, so no provider has to carry the id for its consumers.
 */
export function SessionUserProvider({ children, userId }: { children: ReactNode; userId: string }) {
  return <SessionUserContext value={userId}>{children}</SessionUserContext>;
}

export function useSessionUserId(): string {
  const userId = useContext(SessionUserContext);
  if (userId === null) {
    throw new Error("useSessionUserId must be used within a session user provider.");
  }
  return userId;
}
