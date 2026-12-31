import { type FormEvent, useState } from "react";
import { useSession } from "../hooks/useAuth";
import {
	type Post,
	useCanEdit,
	useCreatePost,
	useDeletePost,
	usePosts,
	useUpdatePost,
} from "../hooks/usePosts";
import { LoadMore } from "./LoadMore";
import styles from "./PostsPanel.module.css";

export function PostsPanel() {
	const { user } = useSession();
	const list = usePosts();
	const posts = list.data?.pages.flat();

	return (
		<section className={styles.panel}>
			{user ? (
				<Composer />
			) : (
				<p className="hint">Sign in to write a post. Drafts are visible only to you.</p>
			)}

			{!posts && list.error && (
				<p className="error" role="alert">
					{list.error.message}
				</p>
			)}

			{list.isPending && <p className="hint">Loading posts...</p>}

			{posts?.length === 0 && (
				<p className="hint">
					No posts yet. Run <code>bun run db:seed</code>, or write one.
				</p>
			)}

			<ul className={styles.posts}>
				{posts?.map((post) => (
					<PostItem key={post.id} post={post} />
				))}
			</ul>

			<LoadMore list={list} />
		</section>
	);
}

function Composer() {
	const create = useCreatePost();

	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");

	function submit(event: FormEvent) {
		event.preventDefault();

		create.mutate(
			{ title, body },
			{
				// Only on success, so a failed create keeps what the user typed.
				onSuccess: () => {
					setTitle("");
					setBody("");
				},
			},
		);
	}

	return (
		<form onSubmit={submit}>
			<label>
				Title
				<input
					value={title}
					onChange={(event) => setTitle(event.target.value)}
					required
					maxLength={200}
				/>
			</label>

			<label>
				Body
				<textarea
					value={body}
					onChange={(event) => setBody(event.target.value)}
					required
					rows={3}
				/>
			</label>

			<button type="submit" disabled={create.isPending}>
				Create post
			</button>

			{create.error && (
				<p className="error" role="alert">
					{create.error.message}
				</p>
			)}
		</form>
	);
}

function PostItem({ post }: { post: Post }) {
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
		<li className={styles.post}>
			<div className={styles.content}>
				<strong>{post.title}</strong>{" "}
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
		</li>
	);
}
