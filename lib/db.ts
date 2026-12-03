import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

// One pool for the whole app. New code should use `db` (Drizzle); `pool` is
// kept for the existing raw-SQL auth queries.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});

export const db = drizzle({ client: pool, schema });
