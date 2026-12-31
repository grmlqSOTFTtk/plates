import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Logger } from "../lib/logger";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

/**
 * Nothing connects at import time - `pg` only opens a socket on the first query.
 * The app builds its database in `src/index.ts` and passes it down, which is what
 * lets the tests swap in PGlite without touching a real server.
 */
export function createDatabase(
	connectionString: string,
	log: Pick<Logger, "warn">,
): { db: Database; pool: Pool } {
	const pool = new Pool({
		connectionString,
		// pg waits forever by default. A request that cannot get a connection should fail
		// while its caller is still there.
		connectionTimeoutMillis: 5_000,
		// Postgres cancels the query itself; the second limit is for a server that is gone.
		statement_timeout: 10_000,
		query_timeout: 12_000,
	});

	// Without a listener, Postgres closing an idle connection (a restart, a failover) is an
	// uncaught error that ends the process. The pool has already dropped the connection.
	pool.on("error", (err) => log.warn({ err }, "idle database connection lost"));

	const db = drizzle(pool, { schema });

	return { db, pool };
}

/**
 * One round trip, for the readiness probe. Lives here rather than in the router
 * that calls it because the routers are transport: they translate a request into
 * a service call and a result into a response, and a query written into one is
 * the first of many. The services own the queries that mean something; this is
 * the one that means nothing except "the pool can reach Postgres".
 */
export async function pingDatabase(db: Database): Promise<void> {
	await db.execute(sql`select 1`);
}

export { schema };
