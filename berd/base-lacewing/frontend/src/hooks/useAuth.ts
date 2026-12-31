import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import type { inferOutput } from "@trpc/tanstack-react-query";
import { client, trpc } from "../lib/trpc";

export type CurrentUser = inferOutput<typeof trpc.auth.me>;

const SESSION_KEY = ["session"];

function isUnauthorized(error: unknown): boolean {
	return error instanceof TRPCClientError && error.data?.code === "UNAUTHORIZED";
}

/**
 * The tokens are in httpOnly cookies, so "am I signed in?" is a question for the server.
 * A 401 usually means the short access token lapsed; the refresh cookie lasts days.
 */
async function restoreSession(): Promise<CurrentUser | null> {
	try {
		return await client.auth.me.query();
	} catch (error) {
		if (!isUnauthorized(error)) throw error;
	}

	try {
		return await client.auth.refresh.mutate();
	} catch (error) {
		if (!isUnauthorized(error)) throw error;

		return null;
	}
}

/**
 * The signed-in user, shared by every component that asks.
 *
 * A query and not an effect, because a refresh token works once: StrictMode runs effects
 * twice in development, and the second refresh would be refused.
 */
export function useSession() {
	const { data, isPending } = useQuery({
		queryKey: SESSION_KEY,
		queryFn: restoreSession,
		staleTime: Number.POSITIVE_INFINITY,
		// Otherwise a failed check is repeated by every panel that mounts, and App unmounts
		// the panels while it runs: with the backend down, that never ends.
		retryOnMount: false,
	});

	return { user: data ?? null, ready: !isPending };
}

/** What a caller may see depends on who they are, so a new session drops the old data. */
function useSetSession() {
	const queryClient = useQueryClient();

	return async (user: CurrentUser | null) => {
		queryClient.setQueryData(SESSION_KEY, user);

		await Promise.all([
			queryClient.resetQueries(trpc.post.pathFilter()),
			queryClient.resetQueries(trpc.user.pathFilter()),
		]);
	};
}

export function useLogin() {
	const setSession = useSetSession();

	return useMutation(trpc.auth.login.mutationOptions({ onSuccess: setSession }));
}

export function useRegister() {
	const setSession = useSetSession();

	return useMutation(trpc.auth.register.mutationOptions({ onSuccess: setSession }));
}

export function useLogout() {
	const setSession = useSetSession();

	return useMutation(trpc.auth.logout.mutationOptions({ onSuccess: () => setSession(null) }));
}
