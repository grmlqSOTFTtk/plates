import { useMutation, useQueryClient, useSuspenseInfiniteQuery } from "@tanstack/react-query";
import type { inferOutput } from "@trpc/tanstack-react-query";
import { trpc } from "../lib/trpc";
import { mapPages, nextCursor, PAGE_SIZE } from "./pages";

export type ManagedUser = inferOutput<typeof trpc.user.list>[number];

/** Admin only. The service checks the role; the redirect in routes/admin.tsx is a courtesy. */
export const usersQuery = trpc.user.list.infiniteQueryOptions(
	{ limit: PAGE_SIZE },
	{ getNextPageParam: nextCursor },
);

export function useUsers() {
	return useSuspenseInfiniteQuery(usersQuery);
}

export function useSetRole() {
	const queryClient = useQueryClient();

	return useMutation(
		trpc.user.setRole.mutationOptions({
			onSuccess: (updated) => {
				queryClient.setQueryData(usersQuery.queryKey, (data) =>
					mapPages(data, (users) =>
						users.map((u) => (u.id === updated.id ? updated : u)),
					),
				);
			},
		}),
	);
}

export function useDeleteUser() {
	const queryClient = useQueryClient();

	return useMutation(
		trpc.user.delete.mutationOptions({
			onSuccess: (_, { userId }) => {
				queryClient.setQueryData(usersQuery.queryKey, (data) =>
					mapPages(data, (users) => users.filter((u) => u.id !== userId)),
				);
				// A page is now one short, which would read as the last one.
				void queryClient.invalidateQueries(usersQuery);

				// Their posts are deleted with them.
				return queryClient.invalidateQueries(trpc.post.pathFilter());
			},
		}),
	);
}
