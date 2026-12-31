import { afterEach, describe, expect, it, jest } from "@jest/globals";

describe("checkTokenConfig", () => {
	const original = { ...process.env };

	afterEach(() => {
		process.env = { ...original };
		jest.resetModules();
	});

	const checkWith = async (changes: Record<string, string>): Promise<void> => {
		Object.assign(process.env, changes);
		jest.resetModules();
		const { checkTokenConfig } =
			jest.requireActual<typeof import("../auth")>("../auth");
		await checkTokenConfig();
	};

	it("passes on random secrets", async () => {
		await expect(checkWith({})).resolves.toBeUndefined();
	});

	it.each(["JWT_SECRET", "JWT_REFRESH_SECRET"])(
		"refuses a %s a person made up",
		async (name) => {
			await expect(checkWith({ [name]: "a".repeat(48) })).rejects.toMatchObject({
				code: "ENTROPY_CHECK_FAILED",
			});
		}
	);

	it("refuses an access lifetime over lacewing's cap", async () => {
		await expect(checkWith({ JWT_ACCESS_EXPIRY: "2h" })).rejects.toThrow("exceeds the 3600s cap");
	});
});
