import { z } from "zod";
import { masterTextSchema } from "@/lib/validations/master-amount";

const contactNameMessage =
  "Enter a name for each contact (up to 100 characters), or remove the contact.";

const customerContactSchema = z.object({
  isActive: z.boolean(),
  name: z.string().trim(),
  phones: z.array(z.object({ number: z.string().trim() })),
});

/**
 * Server request schema for the customers master. Field order and messages match the
 * client validation. The schema keeps an agency name
 * that was stored while the customer was an agent, so `agencyName` survives a switch to
 * individual.
 */
export const customerSchema = z
  .strictObject({
    agencyName: z.string().trim().max(100, "Enter agency name (up to 100 characters).").default(""),
    contacts: z.array(customerContactSchema),
    customerType: masterTextSchema("customer type").refine(
      (value) => value === "direct" || value === "agent",
      "Select individual or agent as the customer type."
    ),
    expectedVersion: z.number().int().positive().nullable(),
    name: masterTextSchema("name"),
  })
  .superRefine(({ contacts }, context) => {
    for (const [index, contact] of contacts.entries()) {
      if (!contact.name || contact.name.length > 100) {
        context.addIssue({
          code: "custom",
          message: contactNameMessage,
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

export type CustomerInput = z.infer<typeof customerSchema>;
