import { Elysia } from "elysia";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app";
import { createDatabase } from "../../db";
import { AppError, type ErrorCode } from "../../lib/errors";
import { recordingLogger } from "../../test/log";
import { httpErrors } from "../errors";

const ERROR = 50;

describe("http errors", () => {
	let recorded: ReturnType<typeof recordingLogger>;

	beforeEach(() => {
		recorded = recordingLogger();
	});

	/** What a client gets when a route throws this. */
	async function answerTo(error: Error) {
		const app = new Elysia().use(httpErrors(recorded.log)).get("/", () => {
			throw error;
		});
		const response = await app.handle(
			new Request("http://localhost/", { headers: { "x-request-id": "req-1" } }),
		);

		expect(response.headers.get("x-request-id")).toBe("req-1");

		return { status: response.status, body: await response.json() };
	}

	it.each<[ErrorCode, number]>([
		["BAD_REQUEST", 400],
		["UNAUTHORIZED", 401],
		["FORBIDDEN", 403],
		["NOT_FOUND", 404],
		["CONFLICT", 409],
	])("answers AppError %s with %i and its own message", async (code, status) => {
		expect(await answerTo(new AppError(code, "said to the client"))).toEqual({
			status,
			body: { error: { code, message: "said to the client", requestId: "req-1" } },
		});
		expect(recorded.lines.some((line) => line.level === ERROR)).toBe(false);
	});

	it.each([
		["an AppError coded INTERNAL", new AppError("INTERNAL", "pool exhausted on db-3")],
		[
			"a foreign error whose code reads like one of Elysia's",
			Object.assign(new Error("pool exhausted on db-3"), { code: "NOT_FOUND" }),
		],
		[
			"a foreign error that carries a status",
			Object.assign(new Error("pool exhausted on db-3"), { status: 404 }),
		],
	])("logs %s and tells the client nothing", async (_name, error) => {
		expect(await answerTo(error)).toEqual({
			status: 500,
			body: {
				error: { code: "INTERNAL", message: "Internal server error", requestId: "req-1" },
			},
		});
		expect(recorded.lines).toContainEqual(
			expect.objectContaining({
				level: ERROR,
				requestId: "req-1",
				err: expect.objectContaining({ message: "pool exhausted on db-3" }),
			}),
		);
	});

	it("answers an unknown route with the same body, and logs it as a rejection", async () => {
		const { db } = createDatabase(
			"postgres://unused:unused@127.0.0.1:1/unused",
			recordingLogger().log,
		);
		const app = createApp({ db, log: recorded.log });

		const response = await app.handle(new Request("http://localhost/nope"));
		const requestId = response.headers.get("x-request-id");

		expect(requestId).toBeTruthy();
		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({
			error: { code: "NOT_FOUND", message: "Route not found", requestId },
		});

		await expect
			.poll(() => recorded.lines.find((line) => line.msg === "http"))
			.toMatchObject({ requestId, status: 404, durationMs: expect.any(Number) });
		expect(recorded.lines.some((line) => line.level === ERROR)).toBe(false);
	});
});
