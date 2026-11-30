import { z } from "zod";

export const customerDetailsSchema = z
  .object({
    contacts: z.array(
      z.object({
        name: z.string(),
        phones: z.array(z.object({ number: z.string() })),
      })
    ),
    customerType: z
      .string()
      .optional()
      .refine(
        (type) => type === "direct" || type === "agent",
        "Select individual or agent as the customer type."
      ),
  })
  .superRefine(({ contacts }, context) => {
    for (const [index, contact] of contacts.entries()) {
      if (!contact.name || contact.name.length > 100) {
        context.addIssue({
          code: "custom",
          message: "Enter a name for each contact (up to 100 characters), or remove the contact.",
          path: ["contacts", index, "name"],
        });
        return;
      }
      const numbers = new Set<string>();
      for (const [phoneIndex, phone] of contact.phones.entries()) {
        if (!phone.number) {
          context.addIssue({
            code: "custom",
            message: `Enter a phone number for ${contact.name}, or remove the empty phone row.`,
            path: ["contacts", index, "phones", phoneIndex, "number"],
          });
          return;
        }
        if (numbers.has(phone.number)) {
          context.addIssue({
            code: "custom",
            message: `The same phone number is listed more than once for ${contact.name}.`,
            path: ["contacts", index, "phones", phoneIndex, "number"],
          });
          return;
        }
        numbers.add(phone.number);
      }
    }
  });
