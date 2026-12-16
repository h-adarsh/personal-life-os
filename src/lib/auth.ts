import { APIError, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { count } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { user as userTable } from "@/db/schema/auth";
import { getServerEnv } from "@/lib/env";

const signUpPayloadSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password must be at most 128 characters long."),
  name: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(100, "Name is too long."),
});

async function assertSingleOwnerAllowed(emailInput: string): Promise<void> {
  const { ALLOWED_OWNER_EMAIL } = getServerEnv();
  const normalizedEmail = emailInput.trim().toLowerCase();

  if (normalizedEmail !== ALLOWED_OWNER_EMAIL) {
    throw new APIError("FORBIDDEN", {
      message:
        "Registration is restricted to the configured Life OS owner email.",
    });
  }

  const [row] = await db.select({ total: count() }).from(userTable);
  const existingUsers = Number(row?.total ?? 0);

  if (existingUsers >= 1) {
    throw new APIError("FORBIDDEN", {
      message:
        "An owner account already exists. Registration is permanently locked.",
    });
  }
}

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh daily
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5-minute signed cookie cache avoids DB lookup per navigation
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") {
        return;
      }

      const parsed = signUpPayloadSchema.safeParse(ctx.body);
      if (!parsed.success) {
        const message =
          parsed.error.issues[0]?.message ?? "Invalid registration details.";
        throw new APIError("BAD_REQUEST", { message });
      }

      await assertSingleOwnerAllowed(parsed.data.email);
    }),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (newUser) => {
          await assertSingleOwnerAllowed(newUser.email);
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export async function isOwnerRegistered(): Promise<boolean> {
  const [row] = await db.select({ total: count() }).from(userTable);
  return Number(row?.total ?? 0) >= 1;
}
