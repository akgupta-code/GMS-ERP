"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { fetchMyProfile, type SaveMyProfileInput, saveMyProfile } from "@/fetchers/profile";
import { AUTH_QUERY_KEYS } from "@/queries/auth/keys";
import { daybookKeys } from "@/queries/daybook/keys";
import { profileKeys } from "@/queries/profile/keys";

// The picture link lasts an hour, so the profile is read again well before it expires.
const PROFILE_STALE_MS = 30 * 60 * 1000;

/** The signed-in member's own name and picture. */
export function useMyProfile() {
  const userId = useSessionUserId();
  return useQuery({
    queryFn: () => fetchMyProfile(userId),
    queryKey: profileKeys.me(userId),
    staleTime: PROFILE_STALE_MS,
  });
}

/**
 * Saves the member's name and picture. A saved name shows in the day book and on the People tab,
 * so those reads are refreshed with the profile.
 */
export function useSaveMyProfile() {
  const userId = useSessionUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveMyProfileInput) => saveMyProfile(userId, input),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKeys.me(userId), profile);
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.accessSettings });
      queryClient.invalidateQueries({ queryKey: daybookKeys.all });
    },
  });
}
