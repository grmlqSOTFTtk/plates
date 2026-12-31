import { type } from "arktype";
import { and, desc, eq, sql } from "drizzle-orm";
import { type Post, posts } from "../db/schema";
import { AppError, parseInput } from "../lib/errors";
import type { ServiceCtx } from "./context";

export const ListPostsInput = type({
	"limit?": "1 <= number.integer <= 100",
	"publishedOnly?": "boolean",
	// The id of the last post you have. Leave it out for the first page.
	"cursor?": "string.uuid",
});

export const PostIdInput = type({ id: "string.uuid" });

export const CreatePostInput = type({
	title: "1 <= string <= 200",
	body: "1 <= string <= 10000",
	"published?": "boolean",
});

export const UpdatePostInput = type({
	id: "string.uuid",
	"title?": "1 <= string <= 200",
	"body?": "1 <= string <= 10000",
	"published?": "boolean",
});

/** Fails when the cursor's post is gone: an empty page would look like the end of the list. */
async function olderThan(ctx: ServiceCtx, cursor: string) {
	const last = await ctx.db.query.posts.findFirst({
		columns: { id: true },
		where: eq(posts.id, cursor),
	});

	if (!last) {
		throw new AppError("BAD_REQUEST", "The list has changed. Load it again.");
	}

	// Compared in SQL because a JavaScript Date drops the microseconds.
	return sql`(${posts.createdAt}, ${posts.id}) < (select c.created_at, c.id from posts c where c.id = ${cursor})`;
}

export async function listPosts(ctx: ServiceCtx, input: unknown): Promise<Post[]> {
	const { limit, publishedOnly, cursor } = parseInput(ListPostsInput, input);

	return ctx.db.query.posts.findMany({
		where: and(
			publishedOnly ? eq(posts.published, true) : undefined,
			cursor ? await olderThan(ctx, cursor) : undefined,
		),
		// The id settles ties, so no post is on two pages or on none.
		orderBy: [desc(posts.createdAt), desc(posts.id)],
		limit: limit ?? 20,
	});
}

export async function getPost(ctx: ServiceCtx, input: unknown): Promise<Post> {
	const { id } = parseInput(PostIdInput, input);

	const post = await ctx.db.query.posts.findFirst({ where: eq(posts.id, id) });

	if (!post) {
		throw new AppError("NOT_FOUND", `No post with id ${id}`);
	}

	return post;
}

export async function createPost(ctx: ServiceCtx, input: unknown): Promise<Post> {
	const { title, body, published } = parseInput(CreatePostInput, input);

	const [post] = await ctx.db
		.insert(posts)
		.values({ title, body, published: published ?? false })
		.returning();

	if (!post) {
		throw new AppError("INTERNAL", "Insert returned no row");
	}

	return post;
}

export async function updatePost(ctx: ServiceCtx, input: unknown): Promise<Post> {
	const { id, ...changes } = parseInput(UpdatePostInput, input);

	if (Object.keys(changes).length === 0) {
		throw new AppError("BAD_REQUEST", "Nothing to update");
	}

	const [post] = await ctx.db
		.update(posts)
		.set({ ...changes, updatedAt: new Date() })
		.where(eq(posts.id, id))
		.returning();

	if (!post) {
		throw new AppError("NOT_FOUND", `No post with id ${id}`);
	}

	return post;
}

export async function deletePost(ctx: ServiceCtx, input: unknown): Promise<{ id: string }> {
	const { id } = parseInput(PostIdInput, input);

	const [post] = await ctx.db.delete(posts).where(eq(posts.id, id)).returning();

	if (!post) {
		throw new AppError("NOT_FOUND", `No post with id ${id}`);
	}

	return { id: post.id };
}
