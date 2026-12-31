import { canMutate } from "@berd/backend/policy";
import {
	useMutation,
	useQueryClient,
	useSuspenseInfiniteQuery,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { TRPCClientError } from "@trpc/client";
import type { inferOutput } from "@trpc/tanstack-react-query";
import { trpc } from "../lib/trpc";
import { mapPages, nextCursor, PAGE_SIZE } from "./pages";
import { useSession } from "./useAuth";

export type Post = inferOutput<typeof trpc.post.list>[number];

export const postsQuery = trpc.post.list.infiniteQueryOptions(
	{ limit: PAGE_SIZE },
	{ getNextPageParam: nextCursor },
);

export const postQuery = (id: string) => trpc.post.byId.queryOptions({ id });

export function usePosts() {
	return useSuspenseInfiniteQuery(postsQuery);
}

export function usePost(id: string): Post {
	return useSuspenseQuery(postQuery(id)).data;
}

/** An id in the URL that names no post, or is not an id at all. */
export function isMissingPost(error: unknown): boolean {
	return (
		error instanceof TRPCClientError &&
		(error.data?.code === "NOT_FOUND" || error.data?.code === "BAD_REQUEST")
	);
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
	const queryClient = useQueryClient();
	const updatePosts = useUpdatePosts();

	return useMutation(
		trpc.post.update.mutationOptions({
			onSuccess: (updated) => {
				updatePosts((posts) => posts.map((p) => (p.id === updated.id ? updated : p)));
				queryClient.setQueryData(postQuery(updated.id).queryKey, updated);
			},
		}),
	);
}

export function useDeletePost() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const updatePosts = useUpdatePosts();

	return useMutation(
		trpc.post.delete.mutationOptions({
			onSuccess: async (_, { id }) => {
				updatePosts((posts) => posts.filter((p) => p.id !== id));
				// A page is now one short, which would read as the last one.
				void queryClient.invalidateQueries(postsQuery);
				// Leave first: the post's own page would fetch it again and get a 404.
				await navigate({ to: "/" });
				queryClient.removeQueries(postQuery(id));
			},
		}),
	);
}

/**
 * `canMutate` is the function post.service.ts calls, imported from the server. Here it
 * only decides which buttons to draw; the server checks again.
 */
export function useCanEdit(post: Post): boolean {
	const user = useSession();

	return user !== null && canMutate(user, post.authorId);
}
