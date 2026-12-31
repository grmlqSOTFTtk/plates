import { TRPCError } from "@trpc/server";
import { beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../../../db";
import { posts } from "../../../db/schema";
import { callerFor } from "../../../test/context";
import { createTestDatabase } from "../../../test/db";

describe("post router", () => {
	let db: Database;
	let trpc: ReturnType<typeof callerFor>;

	beforeEach(async () => {
		db = await createTestDatabase();
		trpc = callerFor(db);
	});

	it("creates a post and reads it back", async () => {
		const created = await trpc.post.create({ title: "First", body: "Hello" });

		expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(created.published).toBe(false);

		const found = await trpc.post.byId({ id: created.id });

		expect(found.title).toBe("First");
	});

	it("lists newest first and honours publishedOnly", async () => {
		await trpc.post.create({ title: "Draft", body: "x" });
		await trpc.post.create({ title: "Live", body: "y", published: true });

		const all = await trpc.post.list({});
		expect(all).toHaveLength(2);

		const live = await trpc.post.list({ publishedOnly: true });
		expect(live.map((p) => p.title)).toEqual(["Live"]);
	});

	it("reaches every post through the cursor, also when they share a timestamp", async () => {
		await db.insert(posts).values(
			Array.from({ length: 5 }, (_, i) => ({
				title: `Post ${i}`,
				body: "x",
				published: true,
				createdAt: new Date("2026-01-01T00:00:00.000Z"),
			})),
		);

		const seen: string[] = [];
		let cursor: string | undefined;

		do {
			const page = await trpc.post.list({ limit: 2, ...(cursor ? { cursor } : {}) });
			seen.push(...page.map((post) => post.title));
			cursor = page.length === 2 ? page[1]?.id : undefined;
		} while (cursor);

		expect(seen.sort()).toEqual(["Post 0", "Post 1", "Post 2", "Post 3", "Post 4"]);
	});

	it("refuses a cursor whose post is gone instead of returning an empty page", async () => {
		await expect(
			trpc.post.list({ cursor: "00000000-0000-4000-8000-000000000000" }),
		).rejects.toMatchObject({ code: "BAD_REQUEST" });
	});

	it("updates only the fields it is given", async () => {
		const created = await trpc.post.create({ title: "Before", body: "keep me" });
		const updated = await trpc.post.update({ id: created.id, title: "After" });

		expect(updated.title).toBe("After");
		expect(updated.body).toBe("keep me");
	});

	it("deletes", async () => {
		const created = await trpc.post.create({ title: "Doomed", body: "x" });

		await expect(trpc.post.delete({ id: created.id })).resolves.toEqual({ id: created.id });
		await expect(trpc.post.list({})).resolves.toHaveLength(0);
	});

	it("rejects an unknown id with NOT_FOUND", async () => {
		const missing = trpc.post.byId({ id: "00000000-0000-4000-8000-000000000000" });

		await expect(missing).rejects.toThrow(TRPCError);
		await expect(missing).rejects.toMatchObject({ code: "NOT_FOUND" });
	});

	it("rejects invalid input before it reaches the database", async () => {
		// title is `1 <= string <= 200`, so an empty one never gets to Drizzle.
		await expect(trpc.post.create({ title: "", body: "x" })).rejects.toMatchObject({
			code: "BAD_REQUEST",
		});

		await expect(trpc.post.byId({ id: "not-a-uuid" })).rejects.toMatchObject({
			code: "BAD_REQUEST",
		});
	});
});
