import { TRPCError } from "@trpc/server";
import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { serializeError } from "../logger";

describe("serializeError", () => {
	const failed = new DrizzleQueryError(
		'insert into "users" values ($1, $2)',
		["alice@example.com", "$argon2id$secret"],
		new Error('relation "users" does not exist'),
	);

	it.each([
		["a failed query", failed],
		[
			"a tRPC error around one",
			new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: failed.message,
				cause: failed,
			}),
		],
	])("keeps the parameters of %s out of the log", (_, error) => {
		const logged = JSON.stringify(serializeError(error));

		expect(logged).not.toContain("alice@example.com");
		expect(logged).not.toContain("argon2id");
		expect(logged).toContain("does not exist");
		expect(logged).toContain("insert into");
	});

	it("leaves other errors as pino writes them", () => {
		expect(serializeError(new Error("boom"))).toMatchObject({ type: "Error", message: "boom" });
	});
});
