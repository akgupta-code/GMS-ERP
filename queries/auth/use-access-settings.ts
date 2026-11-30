"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createInvite, deleteInvite, fetchAccessSettings, updateMembership } from "@/fetchers/auth";
import { AUTH_QUERY_KEYS } from "@/queries/auth/keys";

export function useAccessSettings() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryFn: fetchAccessSettings,
    queryKey: AUTH_QUERY_KEYS.accessSettings,
  });
  const createInviteMutation = useMutation({
    mutationFn: createInvite,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.accessSettings }),
  });
  const deleteInviteMutation = useMutation({
    mutationFn: deleteInvite,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.accessSettings }),
  });
  const updateMembershipMutation = useMutation({
    mutationFn: updateMembership,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.accessSettings }),
  });

  return { createInviteMutation, deleteInviteMutation, query, updateMembershipMutation };
}
