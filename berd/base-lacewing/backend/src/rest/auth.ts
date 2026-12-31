import { Elysia } from "elysia";
import type { AppDeps } from "../app";
import { clearedCookies, cookiesForSession } from "../http/cookies";
import { LoginInput, RegisterInput } from "../models/auth";
import { login, logout, me, refresh, register } from "../services/auth.service";
import { restContext } from "./context";
import { REST_PREFIX } from "./prefix";

/**
 * The session cycle, mirroring trpc/routers/auth.ts: tokens go out in httpOnly cookies and
 * only the user comes back in the body. A REST caller that cannot hold cookies has no way
 * to obtain a bearer token here - that is what gRPC's AuthService is for.
 */
export function authRoutes(deps: AppDeps) {
	return new Elysia({ prefix: REST_PREFIX })
		.use(restContext(deps))
		.post(
			"/auth/register",
			async ({ ctx, body, set }) => {
				const session = await register(ctx, body);

				set.headers["set-cookie"] = cookiesForSession(session);
				set.status = 201;

				return session.user;
			},
			{ body: RegisterInput },
		)
		.post(
			"/auth/login",
			async ({ ctx, body, set }) => {
				const session = await login(ctx, body);

				set.headers["set-cookie"] = cookiesForSession(session);

				return session.user;
			},
			{ body: LoginInput },
		)
		.post("/auth/refresh", async ({ ctx, auth, set }) => {
			const session = await refresh(ctx, auth.refreshToken);

			set.headers["set-cookie"] = cookiesForSession(session);

			return session.user;
		})
		.post("/auth/logout", async ({ ctx, auth, set }) => {
			const result = await logout(ctx, auth.refreshToken);

			set.headers["set-cookie"] = clearedCookies();

			return result;
		})
		.get("/auth/me", ({ ctx }) => me(ctx), { signedIn: true });
}
