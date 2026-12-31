import { isUniqueViolation, prisma, type User } from "../db/prisma";
import { httpError, type HttpError } from "../middleware/errorHandler";
import logger from "../utils/logger";
import {
	toAccount,
	toPublicUser,
	type Account,
	type ListUsersQuery,
	type PublicUser,
	type PublicUserPage,
	type UpdateAccountInput,
} from "../models/user.model";
import { verifyPassword } from "./password.service";

/**
 * The token is signed and unexpired, but the row is gone: the account was
 * closed after the token was minted. 401 rather than 404, because the caller
 * has no session to speak of, and the cookies should be treated as dead.
 */
const accountGone = (userId: string): HttpError =>
	httpError(401, "This account no longer exists.", {
		errorCode: "UNAUTHENTICATED",
		logContext: { userId },
	});

export const findAccount = async (userId: string): Promise<Account> => {
	const user = await prisma.orm.public.User.first({ id: userId });

	if (!user) throw accountGone(userId);

	return toAccount(user);
};

/**
 * The patch is the parsed body of a strict schema, so its keys are the
 * endpoint's allowlist rather than whatever the caller sent. No read before
 * the write: a missing row updates nothing and comes back null, and there is no window
 * between a lookup and an update for another request to close the account in.
 */
export const updateAccount = async (
	userId: string,
	patch: UpdateAccountInput
): Promise<Account> => {
	let user: User | null;

	try {
		user = await prisma.orm.public.User.where({ id: userId }).updateFirst(patch);
	} catch (error) {
		if (isUniqueViolation(error)) {
			throw httpError(409, "That email address is already registered.", {
				errorCode: "EMAIL_TAKEN",
			});
		}
		throw error;
	}

	if (!user) throw accountGone(userId);

	return toAccount(user);
};

/**
 * Closes the account. Final: the row goes, and the refresh tokens go with it
 * by cascade (db/contract.prisma), so no session can be renewed. The access
 * token in hand stays valid until it expires, which is the window
 * authenticate accepts by not reading the row.
 *
 * A bearer cookie says this request came from a session somebody opened. It
 * does not say the person at the other end is still the owner, so this asks
 * for the password again.
 */
export const deleteAccount = async (userId: string, password: string): Promise<void> => {
	const user = await prisma.orm.public.User.first({ id: userId });

	if (!user) throw accountGone(userId);

	if (!(await verifyPassword(user.passwordHash, password))) {
		throw httpError(401, "Password is incorrect.", {
			errorCode: "INVALID_CREDENTIALS",
			logContext: { userId },
		});
	}

	await prisma.orm.public.User.where({ id: userId }).deleteAndCount();

	logger.info("Account closed", { userId });
};

export const findPublicUser = async (id: string): Promise<PublicUser> => {
	const user = await prisma.orm.public.User.first({ id });

	if (!user) {
		throw httpError(404, "No such user.", { errorCode: "NOT_FOUND" });
	}

	return toPublicUser(user);
};

/**
 * Ordered by (createdAt, id) so the order is total when two accounts share a
 * timestamp. The page and the count run in one transaction so `total` counts
 * the same table the page was cut from.
 */
export const listPublicUsers = async (query: ListUsersQuery): Promise<PublicUserPage> => {
	return prisma.transaction(async (tx): Promise<PublicUserPage> => {
		const users = tx.orm.public.User;
		const rows = await users
			.orderBy((user) => user.createdAt.asc())
			.orderBy((user) => user.id.asc())
			.offset(query.offset)
			.limit(query.limit)
			.all();
		const { total } = await users.aggregate((aggregate) => ({ total: aggregate.count() }));

		return { items: rows.map(toPublicUser), total, limit: query.limit, offset: query.offset };
	});
};
