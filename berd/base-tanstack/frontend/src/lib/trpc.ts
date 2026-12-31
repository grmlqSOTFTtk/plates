import type { AppRouter } from "@berd/backend/trpc";
import { QueryClient } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink, type TRPCClient } from "@trpc/client";
import { createTRPCOptionsProxy, type TRPCOptionsProxy } from "@trpc/tanstack-react-query";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

/**
 * `AppRouter` is a type-only import, so no server code reaches the bundle.
 *
 * The annotations here and on `trpc` are required: without them TypeScript infers a type
 * it cannot name from inside this package and fails with TS2742.
 */
const client: TRPCClient<AppRouter> = createTRPCClient<AppRouter>({
	links: [
		httpBatchLink({
			url: `${API_URL}/trpc`,
		}),
	],
});

export const queryClient = new QueryClient({
	// Most failures here are a 400 or 404, which a retry only delays.
	defaultOptions: { queries: { retry: false } },
});

/** Imported by hooks only, so one layer knows how this app talks to the server. */
export const trpc: TRPCOptionsProxy<AppRouter> = createTRPCOptionsProxy<AppRouter>({
	client,
	queryClient,
});
