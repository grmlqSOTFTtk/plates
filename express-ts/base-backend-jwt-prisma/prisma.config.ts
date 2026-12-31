import { existsSync } from "node:fs";
import { defineConfig as ormConfig } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

/**
 * Prisma does not read .env files, and this template does not carry dotenv:
 * `npm run dev` and `npm start` hand the file to Node itself with
 * `--env-file-if-exists`. The CLI gets the same treatment here through Node's
 * own loader, keyed on NODE_ENV the same way, so `npm run db:migrate` sees the
 * DATABASE_URL the app does and `NODE_ENV=test npm run db:migrate` migrates the
 * database the suite runs against. A real environment variable still wins:
 * loadEnvFile does not overwrite what is already set.
 */
const envFile = `.env.${process.env.NODE_ENV ?? "development"}`;

if (existsSync(envFile)) process.loadEnvFile(envFile);

export default definePrismaConfig({
	orm: ormConfig({
		contract: "./src/db/contract.prisma",
		// Undefined is fine for the commands that never connect (contract emit,
		// migration plan); the ones that do say what is missing.
		db: { connection: process.env.DATABASE_URL },
		formatter: { indent: "tab" },
	}),
});
