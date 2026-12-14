import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
const { Pool } = pg;
import * as schema from "./schema/index.js";

const rawConnectionString =
  process.env.DATABASE_URL ||
  "postgresql://postgres:%40Vivek123@localhost:5432/jigyasa_hms";

// PostgreSQL 18+ warns about legacy SSL aliases such as `sslmode=require`.
// Neon certificates are hostname-verifiable, so use the explicit secure mode.
const connectionString = rawConnectionString.replace(
  /([?&]sslmode=)(prefer|require|verify-ca)(?=&|$)/i,
  "$1verify-full"
);

let pool;

if (process.env.NODE_ENV === "production") {
  pool = new Pool({
    connectionString,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
} else {
  // Next.js development reloads can retain `global.pgPool` after .env changes.
  // Recreate it when the configured database URL changes so the app never
  // keeps using a stale pooled hostname.
  if (!global.pgPool || global.pgPoolConnectionString !== connectionString) {
    if (global.pgPool) {
      void global.pgPool.end().catch(() => undefined);
    }
    global.pgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
    global.pgPoolConnectionString = connectionString;
  }
  pool = global.pgPool;
}

export const db = drizzle(pool, { schema });
export { pool };
export default db;

