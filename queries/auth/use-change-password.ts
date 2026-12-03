"use client";

import { useMutation } from "@tanstack/react-query";
import { changePassword } from "@/fetchers/auth";

export function useChangePassword() {
  return useMutation({ mutationFn: changePassword });
}
