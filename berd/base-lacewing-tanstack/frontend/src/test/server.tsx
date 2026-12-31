import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { cleanup, type RenderOptions, render } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import type { CurrentUser } from "../hooks/useAuth";
import type { Post } from "../hooks/usePosts";
import { queryClient } from "../lib/trpc";
import { createAppRouter } from "../router";

type Handler = (input: never) => unknown;

/** What the fake server answers, by procedure path. Tests replace what they need. */
export const procedures: Record<string, Handler> = {};

/** Every request the page sent, one entry per procedure in a batch. */
export const calls: { path: string; input: unknown; csrf: string | null }[] = [];

const STATUS = { UNAUTHORIZED: 401, FORBIDDEN: 403, NOT_FOUND: 404, INTERNAL_SERVER_ERROR: 500 };

export class Refusal extends Error {
	readonly code: keyof typeof STATUS;

	constructor(code: keyof typeof STATUS, message: string) {
		super(message);
		this.code = code;
	}
}

export const ALICE: CurrentUser = {
	id: "11111111-1111-4111-8111-111111111111",
	email: "alice@example.com",
	name: "Alice",
	role: "user",
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

export const BOB: CurrentUser = {
	...ALICE,
	id: "22222222-2222-4222-8222-222222222222",
	email: "bob@example.com",
	name: "Bob",
};

export function buildPost(overrides: Partial<Post> = {}): Post {
	return {
		id: "99999999-9999-4999-8999-999999999999",
		title: "Hello",
		body: "World",
		published: true,
		authorId: ALICE.id,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		...overrides,
	};
}

function answer(path: string, input: unknown) {
	const handler = procedures[path];

	if (!handler) throw new Error(`The test has no answer for ${path}`);

	try {
		return { result: { data: handler(input as never) } };
	} catch (error) {
		if (!(error instanceof Refusal)) throw error;

		const data = { code: error.code, httpStatus: STATUS[error.code], path };

		return { error: { message: error.message, code: -32000, data } };
	}
}

/** Speaks tRPC's batch format, so the real client runs and only the network is fake. */
async function fakeFetch(url: string, init: RequestInit): Promise<Response> {
	const { pathname, searchParams } = new URL(url);
	const inputs = JSON.parse(String(init.body ?? searchParams.get("input") ?? "{}"));
	const csrf = new Headers(init.headers).get("x-csrf-token");

	const body = pathname
		.replace("/trpc/", "")
		.split(",")
		.map((path, index) => {
			calls.push({ path, input: inputs[index], csrf });

			return answer(path, inputs[index]);
		});

	return Response.json(body);
}

beforeEach(() => {
	vi.stubGlobal("fetch", fakeFetch);
	vi.stubGlobal("scrollTo", () => {});

	Object.assign(procedures, {
		"health.ping": () => ({ status: "ok" }),
		"auth.me": () => {
			throw new Refusal("UNAUTHORIZED", "You must be signed in");
		},
		"auth.refresh": () => {
			throw new Refusal("UNAUTHORIZED", "No session");
		},
		"post.list": () => [buildPost()],
	});
});

afterEach(() => {
	cleanup();
	queryClient.clear();
	calls.length = 0;
	for (const path of Object.keys(procedures)) delete procedures[path];
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

/** Renders the whole app at a URL, and returns the router so a test can see where it went. */
export function renderApp(path = "/", options?: Pick<RenderOptions, "wrapper">) {
	const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));

	render(<RouterProvider router={router} />, options);

	return router;
}
