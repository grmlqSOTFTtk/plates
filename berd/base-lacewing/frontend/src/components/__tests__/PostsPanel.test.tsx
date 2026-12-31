import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ALICE, BOB, buildPost, calls, procedures, Refusal, renderApp } from "../../test/server";

const titles = () =>
	screen.getAllByRole("listitem").map((li) => li.querySelector("strong")?.textContent);

describe("posts", () => {
	it("gives an anonymous visitor the list without a composer or edit buttons", async () => {
		renderApp();
		await screen.findByText("Hello");

		expect(screen.getByText(/Sign in to write a post/)).toBeTruthy();
		expect(screen.queryByLabelText("Title")).toBeNull();
		expect(screen.queryByText("Delete")).toBeNull();
	});

	it("lets the author edit a post", async () => {
		procedures["auth.me"] = () => ALICE;

		renderApp();

		expect(await screen.findByText("Unpublish")).toBeTruthy();
		expect(screen.getByText("Delete")).toBeTruthy();
	});

	it("hides the edit buttons on someone else's post", async () => {
		procedures["auth.me"] = () => BOB;

		renderApp();
		await screen.findByText("Hello");

		expect(screen.getByLabelText("Title")).toBeTruthy();
		expect(screen.queryByText("Delete")).toBeNull();
	});

	it("puts a new post at the top and empties the composer", async () => {
		procedures["auth.me"] = () => ALICE;
		procedures["post.create"] = () =>
			buildPost({ id: "33333333-3333-4333-8333-333333333333", title: "Fresh" });

		renderApp();
		await screen.findByText("Hello");
		await userEvent.type(screen.getByLabelText("Title"), "Fresh");
		await userEvent.type(screen.getByLabelText("Body"), "Body text");
		await userEvent.click(screen.getByText("Create post"));

		await waitFor(() => expect(titles()).toEqual(["Fresh", "Hello"]));
		expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("");
		expect(calls.find((call) => call.path === "post.create")?.input).toEqual({
			title: "Fresh",
			body: "Body text",
		});
	});

	it("keeps what was typed when the server refuses a new post", async () => {
		procedures["auth.me"] = () => ALICE;
		procedures["post.create"] = () => {
			throw new Refusal("UNAUTHORIZED", "You must be signed in");
		};

		renderApp();
		await userEvent.type(await screen.findByLabelText("Title"), "Fresh");
		await userEvent.type(screen.getByLabelText("Body"), "Body text");
		await userEvent.click(screen.getByText("Create post"));

		expect((await screen.findByRole("alert")).textContent).toBe("You must be signed in");
		expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("Fresh");
	});

	it("publishes a draft in place", async () => {
		procedures["auth.me"] = () => ALICE;
		procedures["post.list"] = () => [buildPost({ published: false })];
		procedures["post.update"] = () => buildPost({ published: true });

		renderApp();
		await userEvent.click(await screen.findByText("Publish"));

		expect(await screen.findByText("Unpublish")).toBeTruthy();
		expect(calls.find((call) => call.path === "post.update")?.input).toEqual({
			id: buildPost().id,
			published: true,
		});
	});

	it("shows a refused change on the post, and clears it when the next one works", async () => {
		procedures["auth.me"] = () => ALICE;
		procedures["post.delete"] = () => {
			throw new Refusal("FORBIDDEN", "That post belongs to someone else");
		};
		procedures["post.update"] = () => buildPost({ published: false });
		vi.stubGlobal("confirm", () => true);

		renderApp();
		await userEvent.click(await screen.findByText("Delete"));
		expect((await screen.findByRole("alert")).textContent).toBe(
			"That post belongs to someone else",
		);

		await userEvent.click(screen.getByText("Unpublish"));
		await screen.findByText("Publish");
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("deletes only after the confirmation is accepted", async () => {
		let deleted = false;
		procedures["post.list"] = () => (deleted ? [] : [buildPost()]);
		const confirm = vi.fn(() => false);
		vi.stubGlobal("confirm", confirm);
		procedures["auth.me"] = () => ALICE;
		procedures["post.delete"] = () => {
			deleted = true;
			return { id: buildPost().id };
		};

		renderApp();
		await userEvent.click(await screen.findByText("Delete"));
		expect(calls.some((call) => call.path === "post.delete")).toBe(false);

		confirm.mockReturnValue(true);
		await userEvent.click(screen.getByText("Delete"));

		expect(await screen.findByText(/No posts yet/)).toBeTruthy();
	});

	it("says so when the list cannot be loaded", async () => {
		procedures["post.list"] = () => {
			throw new Refusal("INTERNAL_SERVER_ERROR", "Internal server error");
		};

		renderApp();

		expect((await screen.findByRole("alert")).textContent).toBe("Internal server error");
		expect(screen.queryByText(/No posts yet/)).toBeNull();
	});

	it("loads the next page after the last post shown, until there are no more", async () => {
		const all = Array.from({ length: 25 }, (_, i) =>
			buildPost({ id: `${10_000_000 + i}-0000-4000-8000-000000000000`, title: `Post ${i}` }),
		);
		procedures["post.list"] = ({ cursor }: { cursor?: string }) => {
			const start = cursor ? all.findIndex((post) => post.id === cursor) + 1 : 0;

			return all.slice(start, start + 20);
		};

		renderApp();
		await screen.findByText("Post 19");
		expect(screen.queryByText("Post 20")).toBeNull();
		await userEvent.click(screen.getByText("Load more"));

		expect(await screen.findByText("Post 24")).toBeTruthy();
		expect(titles()).toHaveLength(25);
		expect(screen.queryByText("Load more")).toBeNull();
	});

	it("keeps the posts on screen when the next page fails", async () => {
		const page = Array.from({ length: 20 }, (_, i) =>
			buildPost({ id: `${10_000_000 + i}-0000-4000-8000-000000000000`, title: `Post ${i}` }),
		);
		procedures["post.list"] = ({ cursor }: { cursor?: string }) => {
			if (cursor) throw new Refusal("INTERNAL_SERVER_ERROR", "Internal server error");

			return page;
		};

		renderApp();
		await userEvent.click(await screen.findByText("Load more"));

		expect((await screen.findByRole("alert")).textContent).toBe("Internal server error");
		expect(titles()).toHaveLength(20);
		expect(screen.getByText("Load more")).toBeTruthy();
	});
});
