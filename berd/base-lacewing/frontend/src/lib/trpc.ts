import type { AppRouter } from "@berd/backend/trpc";
import { QueryClient } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink, type TRPCClient } from "@trpc/client";
import { createTRPCOptionsProxy, type TRPCOptionsProxy } from "@trpc/tanstack-react-query";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

/**
 * csrf_token is the one cookie the server sets without httpOnly, so that this page can
 * echo it back as a header. A cross-site page can make the browser send the cookie but
 * cannot read it.
 *
 * It is only visible here if it is in scope for this host. With the app and the API on
 * different hosts and no COOKIE_DOMAIN on the backend, no header goes out and every
 * mutation comes back as a CSRF failure.
 */
function csrfToken(): string | undefined {
	return document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/)?.[1];
}

/**
 * `AppRouter` is a type-only import, so no server code reaches the bundle.
 *
 * The annotations here and on `trpc` are required: without them TypeScript infers a type
 * it cannot name from inside this package and fails with TS2742.
 */
export const client: TRPCClient<AppRouter> = createTRPCClient<AppRouter>({
	links: [
		httpBatchLink({
			url: `${API_URL}/trpc`,
			// The tokens live in httpOnly cookies; this makes the browser attach them.
			fetch: (url, options) => fetch(url, { ...options, credentials: "include" }),
			headers: () => {
				const token = csrfToken();

				return token ? { "x-csrf-token": token } : {};
			},
		}),
	],
});

export const queryClient = new QueryClient({
	// Most failures here are a 401, 403 or 404, which a retry only delays.
	defaultOptions: { queries: { retry: false } },
});

/** Imported by hooks only, so one layer knows how this app talks to the server. */
export const trpc: TRPCOptionsProxy<AppRouter> = createTRPCOptionsProxy<AppRouter>({
	client,
	queryClient,
});
