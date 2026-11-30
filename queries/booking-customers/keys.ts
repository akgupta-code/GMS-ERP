export const bookingCustomersKeys = {
  all: ["booking-customers"] as const,
  list: (userId: string) => [...bookingCustomersKeys.all, "list", userId] as const,
};
