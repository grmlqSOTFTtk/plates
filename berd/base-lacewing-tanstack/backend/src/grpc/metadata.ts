import type { Metadata } from "@grpc/grpc-js";
import { parseBearer } from "lacewing";
import { identify } from "../auth/jwt";
import type { Actor } from "../auth/policy";
import type { Logger } from "../lib/logger";

/**
 * The gRPC counterpart of the cookie read in http/auth.ts.
 *
 * gRPC has no cookies, so the access token arrives as request metadata:
 *
 *   const metadata = new grpc.Metadata();
 *   metadata.set("authorization", `Bearer ${accessToken}`);
 *   client.CreatePost(request, metadata, callback);
 *
 * The header goes through lacewing's parseBearer - strict RFC 6750, exactly
 * one well-formed `Bearer <token>`, exact-case scheme, no smuggling a second
 * token in. (No CSRF check here: there is no cookie jar for a cross-site
 * page to ride, the caller had to hold the token to send it.)
 *
 * A missing or rotten token resolves to null - anonymous - and it is the service that
 * decides whether that is good enough (reads: yes; writes: no). Same rules as tRPC,
 * because it is the same service.
 */
export function actorFromMetadata(metadata: Metadata, log: Logger): Promise<Actor | null> {
	const header = metadata.get("authorization")[0];

	return identify(log, () => (typeof header === "string" ? parseBearer(header) : undefined));
}
