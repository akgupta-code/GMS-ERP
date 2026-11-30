export const processingOptionKeys = {
  all: ["processing-options"] as const,
  list: (userId: string) => [...processingOptionKeys.all, "list", userId] as const,
};
