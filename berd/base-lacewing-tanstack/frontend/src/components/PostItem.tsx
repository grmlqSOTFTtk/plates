import { Link } from "@tanstack/react-router";
import { type Post, useCanEdit, useDeletePost, useUpdatePost } from "../hooks/usePosts";
import styles from "./PostItem.module.css";

export function PostItem({ post }: { post: Post }) {
	const canEdit = useCanEdit(post);
	const update = useUpdatePost();
	const remove = useDeletePost();

	const busy = update.isPending || remove.isPending;
	const error = update.error ?? remove.error;

	function togglePublished() {
		remove.reset();
		update.mutate({ id: post.id, published: !post.published });
	}

	function confirmRemove() {
		if (!window.confirm(`Delete "${post.title}"? This cannot be undone.`)) return;

		update.reset();
		remove.mutate({ id: post.id });
	}

	return (
		<article className={styles.post}>
			<div className={styles.content}>
				<strong>
					<Link to="/posts/$postId" params={{ postId: post.id }}>
						{post.title}
					</Link>
				</strong>{" "}
				<span className={`badge ${post.published ? styles.live : styles.draft}`}>
					{post.published ? "published" : "draft"}
				</span>
				<p>{post.body}</p>
				{error && (
					<p className="error" role="alert">
						{error.message}
					</p>
				)}
			</div>

			{canEdit && (
				<div className={styles.actions}>
					<button type="button" disabled={busy} onClick={togglePublished}>
						{post.published ? "Unpublish" : "Publish"}
					</button>
					<button type="button" disabled={busy} onClick={confirmRemove}>
						Delete
					</button>
				</div>
			)}
		</article>
	);
}
