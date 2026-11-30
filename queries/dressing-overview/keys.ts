export const dressingOverviewKeys = {
  all: ["dressing-overview"] as const,
  /** The member's single overview read, the write-invalidation target. */
  current: (userId: string) => [...dressingOverviewKeys.all, "current", userId] as const,
};
