import { Elysia } from "elysia";
import type { AppDeps } from "../app";
import { requireActor } from "../auth/actor";
import { resolveRequestAuth } from "../http/auth";
import { csrfTokensMatch } from "../http/csrf";
import { requestContext } from "../http/request";
import { AppError } from "../lib/errors";
import type { ServiceCtx } from "../services/context";

/**
 * lacewing auth as an Elysia plugin. Every route of an instance that uses it gets `auth`
 * and a ServiceCtx, `ctx`, built as trpc/context.ts builds the tRPC one, plus the CSRF
 * rule; a route opts into needing a session with `signedIn: true`.
 *
 * All of it runs before validation (derive, transform), which is the order tRPC applies
 * its middleware in: a forged or anonymous request learns nothing about the body schema.
 * Elysia's `resolve` would run after.
 *
 * Unnamed, because it holds this app's database and logger: Elysia dedupes named plugins,
 * so a second app would be handed the first one's.
 */
export function restContext({ db, log: root }: AppDeps) {
	return (
		new Elysia()
			.use(requestContext)
			.derive({ as: "scoped" }, async ({ request, requestId }) => {
				const log = root.child({ requestId, transport: "rest" });
				const auth = await resolveRequestAuth(request, log);
				const { actor } = auth;

				const ctx: ServiceCtx = {
					db,
					actor,
					// The user id, never the email - same reasoning as trpc/context.ts.
					log: actor ? log.child({ userId: actor.id, role: actor.role }) : log,
				};

				return { auth, ctx };
			})

			// The csrfGuard of trpc/trpc.ts, for REST: a mutation authenticated by a cookie
			// must echo the csrf_token cookie in x-csrf-token. A hook rather than a macro, so
			// a new route has it without asking.
			.onTransform({ as: "scoped" }, ({ request, auth, ctx }) => {
				if (
					request.method !== "GET" &&
					auth.actorSource === "cookie" &&
					!csrfTokensMatch(auth.csrf.cookie, auth.csrf.header)
				) {
					ctx.log.warn(
						{ event: "csrf.denied" },
						"mutation refused: bad or missing CSRF token",
					);

					throw new AppError("FORBIDDEN", "CSRF token missing or invalid");
				}
			})

			// protectedProcedure's check. An early answer, not the boundary: the service calls
			// requireActor again.
			.macro({
				signedIn: {
					transform({ ctx }) {
						requireActor(ctx?.actor ?? null);
					},
				},
			})
	);
}
