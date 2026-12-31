import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ALICE, buildPost, calls, procedures, Refusal, renderApp } from "../../test/server";

const paths = () => calls.map((call) => call.path);

describe("session", () => {
	it("offers to sign in once the server says nobody is signed in", async () => {
		renderApp();

		expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
		expect(screen.queryByText("Sign out")).toBeNull();
	});

	it("asks for the posts only after the session is restored", async () => {
		procedures["auth.refresh"] = () => ALICE;

		renderApp();
		await screen.findByText("Hello");

		expect(paths().indexOf("auth.refresh")).toBeLessThan(paths().indexOf("post.list"));
	});

	it("trades a lapsed access token for a new one instead of asking to sign in", async () => {
		procedures["auth.refresh"] = () => ALICE;

		renderApp();

		expect(await screen.findByText("Sign out")).toBeTruthy();
	});

	it("spends the refresh token once under StrictMode", async () => {
		procedures["auth.refresh"] = () => ALICE;

		renderApp("/", { wrapper: StrictMode });
		await screen.findByText("Sign out");

		expect(paths().filter((path) => path === "auth.refresh")).toHaveLength(1);
	});

	it("does not spend the refresh token when the server failed for another reason", async () => {
		procedures["auth.me"] = () => {
			throw new Refusal("INTERNAL_SERVER_ERROR", "Internal server error");
		};

		renderApp();
		await screen.findByText("Hello");

		expect(paths()).not.toContain("auth.refresh");
	});

	it("signs in and loads the list again, now with the user's drafts", async () => {
		let signedIn = false;
		procedures["auth.login"] = () => {
			signedIn = true;
			return ALICE;
		};
		procedures["post.list"] = () =>
			signedIn ? [buildPost({ title: "My draft", published: false })] : [buildPost()];

		const router = renderApp("/login");
		await userEvent.type(await screen.findByLabelText("Email"), "alice@example.com");
		await userEvent.type(screen.getByLabelText("Password"), "password123{Enter}");

		expect(await screen.findByText("My draft")).toBeTruthy();
		expect(router.state.location.pathname).toBe("/");
		expect(calls.find((call) => call.path === "auth.login")?.input).toEqual({
			email: "alice@example.com",
			password: "password123",
		});
	});

	it("registers from the register form", async () => {
		procedures["auth.register"] = () => ALICE;

		renderApp("/login");
		await userEvent.click(await screen.findByText("Register"));
		await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
		await userEvent.type(screen.getByLabelText("Name"), "New Person");
		await userEvent.type(screen.getByLabelText("Password"), "password123");
		await userEvent.click(screen.getByText("Create account"));

		await screen.findByText("Sign out");
		expect(calls.find((call) => call.path === "auth.register")?.input).toEqual({
			email: "new@example.com",
			name: "New Person",
			password: "password123",
		});
	});

	it("shows the server's message and keeps the form when sign-in is refused", async () => {
		procedures["auth.login"] = () => {
			throw new Refusal("UNAUTHORIZED", "Invalid email or password");
		};

		renderApp("/login");
		await userEvent.type(await screen.findByLabelText("Email"), "alice@example.com");
		await userEvent.type(screen.getByLabelText("Password"), "wrongpassword{Enter}");

		expect((await screen.findByRole("alert")).textContent).toBe("Invalid email or password");
		expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe("alice@example.com");
	});

	it("drops the user's drafts from the page on sign-out", async () => {
		let signedIn = true;
		procedures["auth.me"] = () => ALICE;
		procedures["auth.logout"] = () => {
			signedIn = false;
			return { ok: true };
		};
		procedures["post.list"] = () =>
			signedIn ? [buildPost({ title: "My draft", published: false })] : [];

		renderApp();
		await screen.findByText("My draft");
		await userEvent.click(screen.getByText("Sign out"));

		await screen.findByRole("link", { name: "Sign in" });
		await waitFor(() => expect(screen.queryByText("My draft")).toBeNull());
	});

	it("echoes the csrf_token cookie as a header", async () => {
		vi.spyOn(document, "cookie", "get").mockReturnValue("other=1; csrf_token=abc123");
		procedures["auth.me"] = () => ALICE;
		procedures["auth.logout"] = () => ({ ok: true });

		renderApp();
		await userEvent.click(await screen.findByText("Sign out"));

		await waitFor(() => expect(paths()).toContain("auth.logout"));
		expect(calls.find((call) => call.path === "auth.logout")?.csrf).toBe("abc123");
	});
});
