import { z } from "zod";

export const signInSchema = z.object({
  email: z.email().trim(),
  password: z.string().min(1),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  password: z.string().min(12).max(128),
});

export const passwordResetSchema = z.object({
  password: z.string().min(12).max(128),
});

export const inviteIdSchema = z.uuid();

export const inviteCreateSchema = z
  .object({
    role: z.enum(["admin", "employee"]),
    validityDays: z.union([z.literal(3), z.literal(7), z.literal(30), z.null()]).default(3),
  })
  .refine(
    (invite) => invite.role !== "admin" || invite.validityDays === 3 || invite.validityDays === 7,
    {
      message: "Admin invites must expire within 7 days.",
      path: ["validityDays"],
    }
  );

export const inviteActivationSchema = z.object({
  email: z.email().trim(),
  password: z.string().min(12).max(128),
  token: z.string().regex(/^[a-f0-9]{64}$/i),
});

export const membershipStatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export const bootstrapClaimSchema = z.object({ bootstrapSecret: z.string().min(32).max(512) });

/** The `/api/auth/session` success body; both session readers in the app parse it. */
export const workspaceSessionSchema = z.object({
  aal2: z.boolean(),
  hasTotp: z.boolean(),
  requiresMfa: z.boolean(),
  role: z.enum(["admin", "employee"]),
  userId: z.string().min(1),
});

export type WorkspaceSession = z.infer<typeof workspaceSessionSchema>;
