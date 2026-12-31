import { canMutate } from "@berd/backend/policy";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { inferOutput } from "@trpc/tanstack-react-query";
import { trpc } from "../lib/trpc";
import { mapPages, nextCursor, PAGE_SIZE } from "./pages";
import { useSession } from "./useAuth";

export type Post = inferOutput<typeof trpc.post.list>[number];

const postsQuery = trpc.post.list.infiniteQueryOptions(
	{ limit: PAGE_SIZE },
	{ getNextPageParam: nextCursor },
);

export function usePosts() {
	return useInfiniteQuery(postsQuery);
}

function useUpdatePosts() {
	const queryClient = useQueryClient();

	return (change: (posts: Post[]) => Post[]) => {
		queryClient.setQueryData(postsQuery.queryKey, (data) => mapPages(data, change));
	};
}

export function useCreatePost() {
	const queryClient = useQueryClient();

	return useMutation(
		trpc.post.create.mutationOptions({
			onSuccess: (created) => {
				queryClient.setQueryData(postsQuery.queryKey, (data) => {
					const [first = [], ...older] = data?.pages ?? [];

					return data && { ...data, pages: [[created, ...first], ...older] };
				});
			},
		}),
	);
}

export function useUpdatePost() {
	const updatePosts = useUpdatePosts();

	return useMutation(
		trpc.post.update.mutationOptions({
			onSuccess: (updated) =>
				updatePosts((posts) => posts.map((p) => (p.id === updated.id ? updated : p))),
		}),
	);
}

export function useDeletePost() {
	const queryClient = useQueryClient();
	const updatePosts = useUpdatePosts();

	return useMutation(
		trpc.post.delete.mutationOptions({
			onSuccess: (_, { id }) => {
				updatePosts((posts) => posts.filter((p) => p.id !== id));
				// A page is now one short, which would read as the last one.
				void queryClient.invalidateQueries(postsQuery);
			},
		}),
	);
}

/**
 * `canMutate` is the function post.service.ts calls, imported from the server. Here it
 * only decides which buttons to draw; the server checks again.
 */
export function useCanEdit(post: Post): boolean {
	const { user } = useSession();

	return user !== null && canMutate(user, post.authorId);
}
