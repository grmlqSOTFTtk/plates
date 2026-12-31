import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { buildPost, calls, procedures, Refusal, renderApp } from "../../test/server";

const POST_URL = `/posts/${buildPost().id}`;

describe("routes", () => {
	it("opens a post on its own page", async () => {
		procedures["post.byId"] = () => buildPost();

		const router = renderApp();
		await userEvent.click(await screen.findByRole("link", { name: "Hello" }));

		await screen.findByText("All posts");
		expect(router.state.location.pathname).toBe(POST_URL);
	});

	it("says there is nothing here for a post that does not exist", async () => {
		procedures["post.byId"] = () => {
			throw new Refusal("NOT_FOUND", "Post not found");
		};

		renderApp(POST_URL);

		expect(await screen.findByText(/There is nothing here/)).toBeTruthy();
	});

	it("goes back to the list after deleting a post from its own page", async () => {
		vi.stubGlobal("confirm", () => true);
		procedures["post.byId"] = () => buildPost();
		procedures["post.list"] = () => [];
		procedures["post.delete"] = () => ({ id: buildPost().id });

		const router = renderApp(POST_URL);
		await userEvent.click(await screen.findByText("Delete"));

		expect(await screen.findByText(/No posts yet/)).toBeTruthy();
		expect(router.state.location.pathname).toBe("/");
		expect(calls.filter((call) => call.path === "post.byId")).toHaveLength(1);
	});

	it("loads the page after a failure when asked to try again", async () => {
		let down = true;
		procedures["post.list"] = () => {
			if (down) throw new Refusal("INTERNAL_SERVER_ERROR", "Internal server error");

			return [buildPost()];
		};

		renderApp();
		await screen.findByRole("alert");
		down = false;
		await userEvent.click(screen.getByText("Try again"));

		expect(await screen.findByText("Hello")).toBeTruthy();
		await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
	});
});
