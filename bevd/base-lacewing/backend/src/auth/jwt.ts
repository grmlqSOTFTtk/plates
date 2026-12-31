import { type } from "arktype";
import {
	accessTokenProfile,
	importKey,
	JWTError,
	type JWTErrorCode,
	jwtVerify,
	newAccessToken,
} from "lacewing";
import { env } from "../config/env";
import type { Logger } from "../lib/logger";
import type { Actor } from "./policy";

/**
 * Access tokens through lacewing, which turns the checklist the old jose
 * version had to get right by hand into things that cannot be gotten wrong:
 * the algorithm allowlist, issuer and audience pinning, a `typ` of `at+jwt`
 * (RFC 9068) that a differently-purposed token can never satisfy, a unique
 * `jti` on every token, and an entropy check on the secret itself: a
 * human-chosen JWT_SECRET refuses to import, and checkTokenConfig() below
 * makes that stop the boot.
 *
 * (Refresh tokens are deliberately not JWTs - see tokens.ts.)
 */
interface Keys {
	key: Awaited<ReturnType<typeof importKey>>;
	profile: ReturnType<typeof accessTokenProfile>;
}

let keys: Promise<Keys> | undefined;

/**
 * Imported on first use, not at import time, so a module that only reaches this file (a
 * router, a test that never signs anything) does not need a real random secret. The
 * promise is cached: concurrent callers await the same import.
 */
function load(): Promise<Keys> {
	keys ??= (async () => {
		const key = await importKey(env.JWT_SECRET, "HS256");

		return {
			key,
			profile: accessTokenProfile({
				issuer: env.JWT_ISSUER,
				audience: env.JWT_AUDIENCE,
				algorithms: ["HS256"],
				keys: key,
				maxTokenAge: env.JWT_ACCESS_EXPIRY,
			}),
		};
	})();

	return keys;
}

const AccessTokenPayload = type({
	/** The user id. `sub` is the registered JWT claim for it. */
	sub: "string > 0",
	email: "string",
	role: "'user' | 'admin'",
});

export type AccessTokenPayload = typeof AccessTokenPayload.infer;

export async function signAccessToken(payload: AccessTokenPayload): Promise<string> {
	const { key } = await load();

	return newAccessToken()
		.issuer(env.JWT_ISSUER)
		.audience(env.JWT_AUDIENCE)
		.subject(payload.sub)
		.claim("email", payload.email)
		.claim("role", payload.role)
		.expiresIn(env.JWT_ACCESS_EXPIRY)
		.sign(key);
}

/**
 * Signs and verifies one token, so a JWT_SECRET that fails the entropy check, or a
 * JWT_ACCESS_EXPIRY over lacewing's 1h cap, stops the boot. Found any later, the first is
 * a JWTError like any bad token's and the second is a 500 on every login.
 */
export async function checkTokenConfig(): Promise<void> {
	const token = await signAccessToken({ sub: "boot-check", email: "", role: "user" });
	const { profile } = await load();

	await jwtVerify(token, profile);
}

/** Why a token was refused: lacewing's code, or a valid token whose claims are not ours. */
type TokenRejection = JWTErrorCode | "UNEXPECTED_CLAIMS";

/**
 * Turns a token into an actor, or into null when lacewing refuses it.
 *
 * lacewing reports every refusal as a JWTError with a `code`. The code goes to the log and
 * stops there: the caller is anonymous whatever the reason, so a client cannot probe which
 * check it failed. Anything that is not a JWTError is a fault of ours and propagates.
 *
 * `readToken` runs in here because parseBearer refuses with a JWTError too.
 */
export async function identify(
	log: Logger,
	readToken: () => string | undefined,
): Promise<Actor | null> {
	// Outside the try: a key that will not import is not the caller's bad token.
	const { profile } = await load();

	const refuse = (code: TokenRejection, claim?: string): null => {
		log.info({ event: "token.rejected", code, claim }, "access token refused");

		return null;
	};

	try {
		const token = readToken();

		if (token === undefined) return null;

		const { payload } = await jwtVerify(token, profile);
		const claims = AccessTokenPayload(payload);

		if (claims instanceof type.errors) return refuse("UNEXPECTED_CLAIMS");

		return { id: claims.sub, email: claims.email, role: claims.role };
	} catch (error) {
		if (error instanceof JWTError) return refuse(error.code, error.claim);

		throw error;
	}
}
