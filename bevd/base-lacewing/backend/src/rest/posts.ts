import { Elysia } from "elysia";
import type { AppDeps } from "../app";
import { CreatePostInput, ListPostsInput, PostIdInput } from "../models/post";
import { createPost, getPost, listPosts } from "../services/post.service";
import { restContext } from "./context";
import { REST_PREFIX } from "./prefix";

/** list/byId/create from trpc/routers/post.ts. Who may see a draft is listPosts' call. */
export function postRoutes(deps: AppDeps) {
	return new Elysia({ prefix: REST_PREFIX })
		.use(restContext(deps))
		.get("/posts", ({ ctx, query }) => listPosts(ctx, query), {
			query: ListPostsInput,
			// A query string is all strings, and ListPostsInput wants a number and a
			// boolean. They are converted here, before validation, so the schema stays the
			// one tRPC uses instead of growing a string-accepting twin. Anything that is not
			// a plain integer or exactly "true"/"false" is left alone and fails validation.
			transform({ query }) {
				const raw: Record<string, unknown> = query;

				if (typeof raw.limit === "string" && /^\d+$/.test(raw.limit)) {
					raw.limit = Number(raw.limit);
				}

				if (raw.publishedOnly === "true" || raw.publishedOnly === "false") {
					raw.publishedOnly = raw.publishedOnly === "true";
				}
			},
		})
		.get("/posts/:id", ({ ctx, params }) => getPost(ctx, params), {
			params: PostIdInput,
		})
		.post(
			"/posts",
			async ({ ctx, body, set }) => {
				const post = await createPost(ctx, body);

				set.status = 201;

				return post;
			},
			{ body: CreatePostInput, signedIn: true },
		);
}
