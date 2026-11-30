export const masterCountKeys = {
  all: ["master-counts"] as const,
  list: (userId: string) => [...masterCountKeys.all, "list", userId] as const,
};
