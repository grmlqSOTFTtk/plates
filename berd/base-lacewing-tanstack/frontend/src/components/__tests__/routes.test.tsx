import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ALICE, buildPost, calls, procedures, Refusal, renderApp } from "../../test/server";

const ADMIN = { ...ALICE, role: "admin" as const };
const POST_URL = `/posts/${buildPost().id}`;

async function signIn() {
	await userEvent.type(await screen.findByLabelText("Email"), "alice@example.com");
	await userEvent.type(screen.getByLabelText("Password"), "password123{Enter}");
}

describe("routes", () => {
	it("sends an anonymous visitor from /admin to sign in, and back afterwards", async () => {
		procedures["auth.login"] = () => ADMIN;
		procedures["user.list"] = () => [ADMIN];

		const router = renderApp("/admin?from=mail");
		await signIn();

		expect(await screen.findByText("admin only")).toBeTruthy();
		expect(router.state.location.href).toBe("/admin?from=mail");
	});

	it.each(["https://evil.example/", "//evil.example/", "/\\evil.example/"])(
		"ignores %s as the page to return to",
		async (target) => {
			procedures["auth.login"] = () => ALICE;

			const router = renderApp(`/login?redirect=${encodeURIComponent(target)}`);
			await signIn();

			await screen.findByText("Hello");
			expect(router.state.location.href).toBe("/");
		},
	);

	it("takes an admin off the users page on sign-out without asking for the users again", async () => {
		procedures["auth.me"] = () => ADMIN;
		procedures["auth.logout"] = () => ({ ok: true });
		procedures["user.list"] = () => [ADMIN];

		const router = renderApp("/admin");
		await screen.findByText("admin only");
		await userEvent.click(screen.getByText("Sign out"));

		await screen.findByLabelText("Email");
		expect(router.state.location.pathname).toBe("/login");
		expect(calls.filter((call) => call.path === "user.list")).toHaveLength(1);
	});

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
		procedures["auth.me"] = () => ALICE;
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
