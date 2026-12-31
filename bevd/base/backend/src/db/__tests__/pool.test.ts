import { expect, it } from "vitest";
import { recordingLogger } from "../../test/log";
import { createDatabase } from "../index";

it("logs a lost idle connection instead of ending the process", async () => {
	const { log, lines } = recordingLogger();
	const { pool } = createDatabase("postgres://unused:unused@127.0.0.1:1/unused", log);

	pool.emit("error", new Error("terminating connection"));

	expect(lines).toMatchObject([{ msg: "idle database connection lost" }]);
	await pool.end();
});
