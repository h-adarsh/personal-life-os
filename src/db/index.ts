import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import * as schema from "@/db/schema";
import { getServerEnv } from "@/lib/env";

export type Database = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  pgClient?: Sql;
  drizzleDb?: Database;
};

function createDatabase(): Database {
  if (globalForDb.drizzleDb) {
    return globalForDb.drizzleDb;
  }

  const { DATABASE_URL } = getServerEnv();

  // Supabase Transaction Pooler (port 6543) requires `prepare: false`.
  // `max: 5` prevents pool exhaustion inside 1 GB RAM deployments.
  const client =
    globalForDb.pgClient ??
    postgres(DATABASE_URL, {
      prepare: false,
      fetch_types: false,
      max: 5,
      idle_timeout: 20,
      max_lifetime: 60 * 30,
      connect_timeout: 10,
      keep_alive: 30,
    });

  const instance = drizzle(client, { schema });

  globalForDb.pgClient = client;
  globalForDb.drizzleDb = instance;

  return instance;
}

export function getDb(): Database {
  return createDatabase();
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    const instance = createDatabase();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
