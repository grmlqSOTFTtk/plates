import { type FormEvent, useState } from "react";
import { useSession } from "../hooks/useAuth";
import { useCreatePost, usePosts } from "../hooks/usePosts";
import { LoadMore } from "./LoadMore";
import { PostItem } from "./PostItem";
import styles from "./PostsPanel.module.css";

export function PostsPanel() {
	const user = useSession();
	const list = usePosts();
	const posts = list.data.pages.flat();

	return (
		<section className={styles.panel}>
			{user ? (
				<Composer />
			) : (
				<p className="hint">Sign in to write a post. Drafts are visible only to you.</p>
			)}

			{posts.length === 0 && (
				<p className="hint">
					No posts yet. Run <code>bun run db:seed</code>, or write one.
				</p>
			)}

			<ul className={styles.posts}>
				{posts.map((post) => (
					<li key={post.id}>
						<PostItem post={post} />
					</li>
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
