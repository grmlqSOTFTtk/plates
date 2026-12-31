import { Elysia, NotFoundError, ParseError, ValidationError } from "elysia";
import { AppError, type ErrorCode } from "../lib/errors";
import type { Logger } from "../lib/logger";
import type { ErrorBody } from "./error-body";
import { requestContext } from "./request";

/** The same statuses tRPC answers with for the same AppError, so the two never disagree. */
const HTTP_STATUS: Record<ErrorCode, number> = {
	BAD_REQUEST: 400,
	UNAUTHORIZED: 401,
	FORBIDDEN: 403,
	NOT_FOUND: 404,
	CONFLICT: 409,
	INTERNAL: 500,
};

/**
 * One body for every error Elysia answers, `{ error: { code, message, requestId } }`: the
 * twin of tRPC's `observe` middleware and gRPC's `toServiceError`. What the caller got wrong
 * keeps its message; anything else is a bug, logged with its stack and answered with a fixed
 * string and the request id to quote.
 *
 * The app uses it before any route, since an Elysia hook reaches only what is registered
 * after it. The tRPC mount answers its own errors. Unnamed, because it holds a logger and
 * Elysia dedupes named plugins: a second app would log to the first one's.
 */
export function httpErrors(root: Logger) {
	return new Elysia()
		.use(requestContext)
		.onError({ as: "scoped" }, ({ error, set, path, requestId }): typeof ErrorBody.infer => {
			const log = root.child({ requestId, transport: "rest" });
			const rejection = rejectionOf(error);

			if (rejection) {
				log.info({ path, code: rejection.code }, "rest rejected");
				set.status = HTTP_STATUS[rejection.code];

				return { error: { ...rejection, requestId } };
			}

			log.error({ path, err: error }, "rest failed");
			set.status = HTTP_STATUS.INTERNAL;

			return {
				error: { code: "INTERNAL", message: "Internal server error", requestId },
			};
		});
}

/**
 * What the caller may be told about an error, or undefined when that is nothing.
 *
 * Narrow on the class, never on Elysia's `code`: Elysia takes `code` from the error's own
 * property when it has one, so an AppError and an unmatched route are both "NOT_FOUND", and
 * a database driver's error arrives under whatever code the driver chose.
 */
function rejectionOf(error: unknown): { code: ErrorCode; message: string } | undefined {
	// An AppError coded INTERNAL is flattened, as tRPC's errorFormatter flattens it.
	if (error instanceof AppError && error.code !== "INTERNAL") {
		return { code: error.code, message: error.message };
	}

	// 400, as under tRPC; Elysia's own default is 422.
	if (error instanceof ValidationError) {
		return { code: "BAD_REQUEST", message: error.all.map(issueLine).join("\n") };
	}

	if (error instanceof ParseError) {
		return { code: "BAD_REQUEST", message: "Malformed request body" };
	}

	if (error instanceof NotFoundError) {
		return { code: "NOT_FOUND", message: "Route not found" };
	}

	return undefined;
}

/**
 * A Standard Schema issue's message has no field name in it ("must be non-empty"); arktype
 * prefixes the path only in its `summary`, which is what parseInput sends. Prefixing it here
 * gives REST the same line, and a client can tell which field was wrong.
 */
function issueLine(issue: { path: string; message: string }): string {
	return issue.path === "root" ? issue.message : `${issue.path} ${issue.message}`;
}
