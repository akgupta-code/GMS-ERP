"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchWorkspaceSession } from "@/fetchers/auth";
import { AUTH_QUERY_KEYS } from "@/queries/auth/keys";

/**
 * The role the server reports for the signed-in member. Only the workspace provider asks for it,
 * and only when the access token carries no `app_role` claim, so the read normally never runs.
 */
export function useWorkspaceSession(enabled: boolean) {
  return useQuery({
    enabled,
    queryFn: fetchWorkspaceSession,
    queryKey: AUTH_QUERY_KEYS.workspaceSession,
  });
}
