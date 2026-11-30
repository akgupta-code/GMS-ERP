/** The sidebar and page badge counts, the write-invalidation target of every factory write. */
export const stageCountKeys = {
  all: ["stage-counts"] as const,
  current: (userId: string) => [...stageCountKeys.all, "current", userId] as const,
};
