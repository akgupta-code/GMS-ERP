"use client";

import { useCallback } from "react";
import { TeamAccessTable } from "@/components/tables/team-access-table";
import { useAccessSettings } from "@/queries/auth/use-access-settings";

interface TeamAccessPanelProps {
  currentUserId: string;
  view: "people" | "invites";
}

export function TeamAccessPanel({ currentUserId, view }: TeamAccessPanelProps) {
  const { query } = useAccessSettings();
  const retry = useCallback(async () => {
    await query.refetch();
  }, [query.refetch]);
  return (
    <TeamAccessTable
      accessSettings={query.data ?? null}
      currentUserId={currentUserId}
      loadError={query.isError ? query.error.message : null}
      loading={query.isPending}
      onRetry={retry}
      view={view}
    />
  );
}
