import { Metadata } from "@grpc/grpc-js";
import { importKey, newAccessToken } from "lacewing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "../../config/env";
import { createDatabase } from "../../db";
import { recordingLogger } from "../../test/log";
import { identify, signAccessToken } from "../jwt";

const ALICE = { sub: "alice-id", email: "alice@example.com", role: "user" as const };
const HOUR_MS = 60 * 60 * 1000;

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllEnvs();
	vi.resetModules();
});

/** Signed with the app's own key, so only what a test changes can be what is refused. */
async function signedWith({ audience = env.JWT_AUDIENCE, role = "user" }): Promise<string> {
	return newAccessToken()
		.issuer(env.JWT_ISSUER)
		.audience(audience)
		.subject(ALICE.sub)
		.claim("email", ALICE.email)
		.claim("role", role)
		.expiresIn("15m")
		.sign(await importKey(env.JWT_SECRET, "HS256"));
}

async function expiredToken(): Promise<string> {
	vi.useFakeTimers({ toFake: ["Date"], now: Date.now() - HOUR_MS });
	const token = await signAccessToken(ALICE);
	vi.useRealTimers();

	return token;
}

describe("identify", () => {
	it("returns the actor a good token names, and logs nothing", async () => {
		const { log, lines } = recordingLogger();
		const token = await signAccessToken(ALICE);

		expect(await identify(log, () => token)).toEqual({
			id: "alice-id",
			email: "alice@example.com",
			role: "user",
		});
		expect(lines).toEqual([]);
	});

	it("treats no token as anonymous without logging a refusal", async () => {
		const { log, lines } = recordingLogger();

		expect(await identify(log, () => undefined)).toBeNull();
		expect(lines).toEqual([]);
	});

	it.each([
		["an expired token", expiredToken, "JWT_EXPIRED"],
		["another service's token", () => signedWith({ audience: "https://other" }), undefined],
		[
			"a token with a role we do not have",
			() => signedWith({ role: "root" }),
			"UNEXPECTED_CLAIMS",
		],
		["something that is not a token", async () => "garbage", undefined],
	])("makes %s anonymous and logs why", async (_name, make, code) => {
		const { log, lines } = recordingLogger();
		const token = await make();

		expect(await identify(log, () => token)).toBeNull();
		expect(lines).toEqual([
			expect.objectContaining({
				event: "token.rejected",
				code: code ?? expect.stringMatching(/^[A-Z_]+$/),
			}),
		]);
		expect(JSON.stringify(lines)).not.toContain(token);
	});

	it("does not mistake a fault of ours for a refused token", async () => {
		const { log } = recordingLogger();

		await expect(
			identify(log, () => {
				throw new Error("cookie jar on fire");
			}),
		).rejects.toThrow("cookie jar on fire");
	});
});

describe("a token config that cannot work", () => {
	/** The app's modules, loaded afresh under a changed environment. */
	async function withEnv(name: string, value: string) {
		vi.stubEnv(name, value);
		vi.resetModules();

		return {
			...(await import("../jwt")),
			...(await import("../../app")),
			...(await import("../../grpc/metadata")),
		};
	}

	it("passes the boot check when the config is sound", async () => {
		const { checkTokenConfig } = await withEnv("JWT_ACCESS_EXPIRY", "1h");

		await expect(checkTokenConfig()).resolves.toBeUndefined();
	});

	it("refuses to boot on a JWT_SECRET a person made up", async () => {
		const { checkTokenConfig } = await withEnv("JWT_SECRET", "a".repeat(48));

		await expect(checkTokenConfig()).rejects.toMatchObject({ code: "ENTROPY_CHECK_FAILED" });
	});

	it("refuses to boot on an access token that outlives lacewing's 1h cap", async () => {
		const { checkTokenConfig } = await withEnv("JWT_ACCESS_EXPIRY", "2h");

		await expect(checkTokenConfig()).rejects.toThrow();
	});

	it("is a logged 500 on REST and tRPC, not a silent sign-out", async () => {
		const { createApp } = await withEnv("JWT_SECRET", "a".repeat(48));
		const { db } = createDatabase(
			"postgres://unused:unused@127.0.0.1:1/unused",
			recordingLogger().log,
		);

		for (const path of ["/api/v1/auth/me", "/trpc/auth.me"]) {
			const { log, lines } = recordingLogger();
			const response = await createApp({ db, log }).handle(
				new Request(`http://localhost${path}`, {
					headers: { authorization: "Bearer x.y.z" },
				}),
			);
			const body = await response.text();

			expect(response.status, path).toBe(500);
			expect(body, path).not.toMatch(/entropy|secret|lacewing/i);
			expect(lines, path).toContainEqual(expect.objectContaining({ level: 50 }));
		}
	});

	it("fails a gRPC call rather than making it anonymous", async () => {
		const { actorFromMetadata } = await withEnv("JWT_SECRET", "a".repeat(48));
		const metadata = new Metadata();
		metadata.set("authorization", "Bearer x.y.z");

		await expect(actorFromMetadata(metadata, recordingLogger().log)).rejects.toMatchObject({
			code: "ENTROPY_CHECK_FAILED",
		});
	});
});
