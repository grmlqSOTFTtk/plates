import { createFileRoute } from "@tanstack/react-router";
import { PostsPanel } from "../components/PostsPanel";
import { postsQuery } from "../hooks/usePosts";

export const Route = createFileRoute("/")({
	loader: ({ context }) =>
		context.queryClient.infiniteQuery({ ...postsQuery, staleTime: "static" }),
	component: PostsPanel,
});
