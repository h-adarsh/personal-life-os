import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .url("DATABASE_URL must be a valid PostgreSQL connection string"),
  DIRECT_URL: z
    .string()
    .url("DIRECT_URL must be a valid PostgreSQL connection string")
    .optional(),
  BETTER_AUTH_SECRET: z
    .string()
    .min(1, "BETTER_AUTH_SECRET is required"),
  BETTER_AUTH_URL: z
    .string()
    .min(1, "BETTER_AUTH_URL is required")
    .url("BETTER_AUTH_URL must be a valid URL"),
  ALLOWED_OWNER_EMAIL: z
    .string()
    .min(1, "ALLOWED_OWNER_EMAIL is required")
    .email("ALLOWED_OWNER_EMAIL must be a valid email address")
    .transform((email) => email.trim().toLowerCase()),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Lazily parses and caches server environment variables so `next build`
 * can compile static artifacts in CI/Docker without runtime secrets present.
 */
export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL || undefined,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    ALLOWED_OWNER_EMAIL: process.env.ALLOWED_OWNER_EMAIL,
  });

  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
