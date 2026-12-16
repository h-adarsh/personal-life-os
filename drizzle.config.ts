import { defineConfig } from "drizzle-kit";

const directUrl = process.env.DIRECT_URL;

if (!directUrl) {
  const hasTypoKey = Boolean(process.env.DIRECT_URl);
  throw new Error(
    hasTypoKey
      ? "DIRECT_URL is missing in .env (found DIRECT_URl with a lowercase 'l' — please rename it to DIRECT_URL)."
      : "DIRECT_URL is required in .env for Drizzle migrations (port 5432 Session Pooler).",
  );
}

export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema/index.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: directUrl,
  },
  strict: true,
  verbose: true,
});
