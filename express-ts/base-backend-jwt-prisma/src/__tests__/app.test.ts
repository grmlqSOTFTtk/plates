import { expect, it } from "@jest/globals";

import { createApp } from "../app";

// Every other suite goes through createTestApp, which passes a handler.
it("builds the app the way main.ts does, with no extra handlers", () => {
	expect(() => createApp()).not.toThrow();
});
