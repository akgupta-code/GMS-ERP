"use client";

import { useMutation } from "@tanstack/react-query";
import { bootstrapAdmin } from "@/fetchers/auth";

export function useBootstrapAdmin() {
  return useMutation({ mutationFn: bootstrapAdmin });
}
