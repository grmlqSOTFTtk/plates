import { afterEach, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../../auth/jwt";
import { resolveActor } from "../actor";

const requestWith = (token: string) =>
	new Request("http://localhost/", { headers: { authorization: `Bearer ${token}` } });

describe("resolveActor", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("reads a refused token as anonymous", async () => {
		expect(await resolveActor(requestWith("garbage"))).toBeNull();
	});

	it("does not mistake a fault of ours for a refused token", async () => {
		const token = await signAccessToken({ sub: "a", email: "a@example.com", role: "user" });
		vi.spyOn(crypto.subtle, "importKey").mockRejectedValue(new Error("no crypto today"));
		vi.spyOn(crypto.subtle, "verify").mockRejectedValue(new Error("no crypto today"));

		await expect(resolveActor(requestWith(token))).rejects.toThrow("no crypto today");
	});
});
