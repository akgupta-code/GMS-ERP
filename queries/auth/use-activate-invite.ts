"use client";

import { useMutation } from "@tanstack/react-query";
import { activateInvite } from "@/fetchers/auth";

export function useActivateInvite() {
  return useMutation({ mutationFn: activateInvite });
}
