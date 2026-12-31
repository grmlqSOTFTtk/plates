import {
	type Query,
	type QueryClient,
	queryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { TRPCClientError } from "@trpc/client";
import type { inferOutput } from "@trpc/tanstack-react-query";
import { client, trpc } from "../lib/trpc";

export type CurrentUser = inferOutput<typeof trpc.auth.me>;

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

const sessionQuery = queryOptions({
	queryKey: ["session"],
	queryFn: restoreSession,
	staleTime: "static",
	// The root route asks again on every navigation, so components do not have to.
	retryOnMount: false,
});

/**
 * For the root route, which waits for this before any loader runs: a loader that went
 * first would be answered as an anonymous caller while the session is being restored.
 */
export async function loadSession(queryClient: QueryClient): Promise<CurrentUser | null> {
	try {
		return await queryClient.query(sessionQuery);
	} catch {
		// The server is down or broken. The page's own loader reports that.
		return null;
	}
}

/** The signed-in user, shared by every component that asks. */
export function useSession(): CurrentUser | null {
	return useQuery(sessionQuery).data ?? null;
}

/**
 * What a caller may see depends on who they are, so a new session drops the old data.
 *
 * The routes run again in between, because /login and /admin send you elsewhere once the
 * user changes. Resetting the admin list first would fetch it with no session.
 */
function useSetSession() {
	const queryClient = useQueryClient();
	const router = useRouter();

	return async (user: CurrentUser | null) => {
		const changedAt = Date.now();
		const isOld = (query: Query) =>
			query.queryKey[0] !== "session" && query.state.dataUpdatedAt <= changedAt;

		queryClient.setQueryData(sessionQuery.queryKey, user);
		queryClient.removeQueries({ type: "inactive", predicate: isOld });
		await router.invalidate();
		await queryClient.resetQueries({ predicate: isOld });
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
