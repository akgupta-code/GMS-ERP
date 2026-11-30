"use client";

import { useMutation } from "@tanstack/react-query";
import { updatePassword } from "@/fetchers/auth";

export function useUpdatePassword() {
  return useMutation({ mutationFn: updatePassword });
}
