import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { PostItem } from "../components/PostItem";
import { isMissingPost, postQuery, usePost } from "../hooks/usePosts";

export const Route = createFileRoute("/posts/$postId")({
	loader: async ({ context, params }) => {
		try {
			return await context.queryClient.query({
				...postQuery(params.postId),
				staleTime: "static",
			});
		} catch (error) {
			if (isMissingPost(error)) throw notFound();

			throw error;
		}
	},
	head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? "Post"} - BERD` }] }),
	component: PostPage,
});

function PostPage() {
	const { postId } = Route.useParams();
	const post = usePost(postId);

	return (
		<>
			<PostItem post={post} />
			<Link to="/">All posts</Link>
		</>
	);
}
