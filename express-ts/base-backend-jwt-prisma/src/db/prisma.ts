import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { Pool } from "pg";
import { env } from "../config/env";
import logger from "../utils/logger";
import type { Contract, Models } from "./contract";
import contractJson from "./contract.json";

/**
 * The pool is built here rather than by Prisma from a URL, because Prisma's own
 * pool options stop at size and connection timeouts and have no statement
 * timeout. Every setting guards a distinct failure mode; the comments say which.
 */
const pool = new Pool({
	connectionString: env.DATABASE_URL,

	// Ceiling on concurrent connections FROM THIS PROCESS. Four replicas at the
	// default of 10 hold forty, and Postgres counts all of them against its
	// global max_connections.
	max: env.DATABASE_POOL_MAX,

	// Hand a connection back rather than holding it open forever while idle.
	// Managed Postgres and NAT gateways both drop idle TCP sessions without
	// telling either end.
	idleTimeoutMillis: env.DATABASE_POOL_IDLE_TIMEOUT_MS,

	// Fail a query that cannot GET a connection, instead of hanging on it.
	// Without this a pool exhausted by one slow query turns into an app that
	// accepts requests and never answers any of them, which looks like a hang
	// rather than an error.
	connectionTimeoutMillis: env.DATABASE_CONNECT_TIMEOUT_MS,

	// Postgres cancels the statement itself at this point, which is the only
	// version of a query timeout that also frees the server-side work. The
	// client-side query_timeout releases the pool slot even when the
	// cancellation is what got lost.
	statement_timeout: env.DATABASE_STATEMENT_TIMEOUT_MS,
	query_timeout: env.DATABASE_STATEMENT_TIMEOUT_MS,

	// A transaction left open holds its locks and its snapshot. Nothing here
	// legitimately sits idle mid-transaction for longer than a single
	// statement is allowed to run.
	idle_in_transaction_session_timeout: env.DATABASE_STATEMENT_TIMEOUT_MS,
});

// node-postgres emits this when an idle connection dies, on a database restart
// for one. Unheard, it is an uncaught exception and takes the process down; the
// pool has already dropped the connection and opens another when asked.
pool.on("error", (error) => {
	logger.warn("Idle database connection lost", { error: error.message });
});

/**
 * One client for the process, and the only import of it outside src/db is from
 * src/services. Controllers and middleware go through a service; that rule is
 * what keeps a query from growing inside a request handler, and it is what
 * makes the services the one place to look when a query is wrong.
 *
 * `log` is where Prisma says that the database was not migrated to this
 * contract. It is a warning, not an error, and the query still runs.
 */
export const prisma = postgres({
	contract: contractFromJson<Contract>(contractJson),
	pg: pool,
	log: logger,
});

/** `prisma`, or the transaction a caller is already in. */
export type DbClient = Pick<typeof prisma, "orm">;

/** A users row as a query returns it. */
export type User = Omit<Models.public_User, "refreshTokens">;

/**
 * One round trip. main.ts calls this at boot so that a bad DATABASE_URL or an
 * unreachable host is a process that fails to start, rather than a
 * healthy-looking service that 500s on the first request; the readiness probe
 * calls it on every check.
 */
export const pingDatabase = async (): Promise<void> => {
	await pool.query("SELECT 1");
};

/**
 * Closes the pool. Called from the shutdown handler in main.ts and from the
 * test setup. An unclosed pool holds its Postgres connections until the server
 * times them out on its own schedule, so a rolling restart transiently needs
 * twice the connection budget; it also keeps the event loop alive, so the
 * process waits out the shutdown timeout instead of exiting on its own.
 */
export const disconnectDatabase = async (): Promise<void> => {
	await pool.end();
};

/** Postgres: unique_violation. */
const UNIQUE_VIOLATION = "23505";

/**
 * The one driver failure a service turns into a status code. Everything else
 * stays a 500, which is the right answer for a connection failure or a schema
 * that does not match the database.
 *
 * Catching it beats checking first: "is this email taken?" followed by an
 * insert is two statements with a gap in the middle, and two concurrent signups
 * both pass the check. The index is the only thing that can answer atomically,
 * so let it answer, and translate what it throws.
 */
export const isUniqueViolation = (error: unknown): boolean =>
	error instanceof Error && "sqlState" in error && error.sqlState === UNIQUE_VIOLATION;
