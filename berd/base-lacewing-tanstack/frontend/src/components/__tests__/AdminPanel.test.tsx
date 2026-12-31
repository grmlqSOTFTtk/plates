import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ALICE, BOB, buildPost, calls, procedures, renderApp } from "../../test/server";

const ADMIN = { ...ALICE, role: "admin" as const };

const row = async (email: string) => {
	const item = (await screen.findByText(email)).closest("li");

	if (!item) throw new Error(`${email} is not in a list`);

	return within(item);
};

describe("admin panel", () => {
	beforeEach(() => {
		procedures["auth.me"] = () => ADMIN;
		procedures["user.list"] = () => [ADMIN, BOB];
	});

	it("is not shown to an ordinary user, and their page never asks for the users", async () => {
		procedures["auth.me"] = () => BOB;

		const router = renderApp("/admin");
		await screen.findByText("Hello");

		expect(router.state.location.pathname).toBe("/");
		expect(screen.queryByText("Users")).toBeNull();
		expect(calls.some((call) => call.path === "user.list")).toBe(false);
	});

	it("offers no way to demote or delete yourself", async () => {
		renderApp("/admin");
		const own = await row(ADMIN.email);

		expect(own.getByText("you")).toBeTruthy();
		expect(own.queryByRole("button")).toBeNull();
	});

	it("promotes a user in place", async () => {
		procedures["user.setRole"] = () => ({ ...BOB, role: "admin" });

		renderApp("/admin");
		await userEvent.click((await row(BOB.email)).getByText("Make admin"));

		expect(await screen.findByText("Demote")).toBeTruthy();
		expect(calls.find((call) => call.path === "user.setRole")?.input).toEqual({
			userId: BOB.id,
			role: "admin",
		});
	});

	it("removes a deleted user together with their posts", async () => {
		let deleted = false;
		vi.stubGlobal("confirm", () => true);
		procedures["post.list"] = () =>
			deleted ? [] : [buildPost({ title: "From Bob", authorId: BOB.id })];
		procedures["user.list"] = () => (deleted ? [ADMIN] : [ADMIN, BOB]);
		procedures["user.delete"] = () => {
			deleted = true;
			return { id: BOB.id };
		};

		renderApp("/admin");
		await userEvent.click((await row(BOB.email)).getByText("Delete"));
		await waitFor(() => expect(screen.queryByText(BOB.email)).toBeNull());
		await userEvent.click(screen.getByRole("link", { name: "Posts" }));

		expect(await screen.findByText(/No posts yet/)).toBeTruthy();
	});
});
