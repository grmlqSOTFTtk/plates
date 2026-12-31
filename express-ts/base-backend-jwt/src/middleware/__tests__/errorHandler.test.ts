import { afterEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";
import logger from "../../utils/logger";
import { createError, errorHandler } from "../errorHandler";

// No async wrapper on the routes: these pin down that Express 5 itself sends
// a rejected or throwing handler to errorHandler, which logs it.
describe("errorHandler with unwrapped handlers", () => {
	const app = express();
	app.get("/rejects", async () => {
		await Promise.resolve();
		throw new Error("database went away");
	});
	app.get("/throws", () => {
		throw createError(404, "Thing not found");
	});
	app.post("/json", express.json(), (_req, res) => {
		res.json({});
	});
	app.use(errorHandler);

	const log = jest.spyOn(logger, "log").mockImplementation(() => logger);

	afterEach(() => {
		log.mockClear();
	});

	it("turns a rejected async handler into a logged 500", async () => {
		const response = await request(app).get("/rejects");

		expect(response.status).toBe(500);
		expect(response.body).toEqual({
			success: false,
			message: "Internal server error",
		});
		expect(log.mock.calls).toContainEqual([
			"error",
			"database went away",
			expect.objectContaining({ statusCode: 500, path: "/rejects", method: "GET" }),
		]);
	});

	it("sends a synchronous http error with its status and message", async () => {
		const response = await request(app).get("/throws");

		expect(response.status).toBe(404);
		expect(response.body).toEqual({ success: false, message: "Thing not found" });
		expect(log.mock.calls).toContainEqual([
			"warn",
			"Thing not found",
			expect.objectContaining({ statusCode: 404, path: "/throws" }),
		]);
	});

	it("answers a body that is not JSON with a 400, logged as a warning", async () => {
		const response = await request(app)
			.post("/json")
			.set("Content-Type", "application/json")
			.send("{not json");

		expect(response.status).toBe(400);
		expect(response.body.success).toBe(false);
		expect(log.mock.calls).toEqual([
			["warn", expect.any(String), expect.objectContaining({ statusCode: 400 })],
		]);
	});
});
