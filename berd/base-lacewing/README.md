# berd/base-lacewing

Bun + Elysia + React + Drizzle, serving REST, tRPC and gRPC over one set of services, with
sessions, roles and CSRF built on [lacewing](https://github.com/Smiduweorc/lacewing). The
frontend is a single page; for separate pages take
[`base-lacewing-tanstack`](../base-lacewing-tanstack).

## Run it

```sh
bun install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
openssl rand -base64 48   # paste into backend/.env as JWT_SECRET
bun run db:up && bun run db:push
bun run db:seed           # alice@example.com (admin) and bob@example.com, both password123
bun run dev               # backend :3000, gRPC :50051, frontend :5173
```

`JWT_SECRET` has to be random. lacewing checks its entropy, and the app does not start on a
passphrase, however long.

## Delete first

The seeded users, the hint in `AuthPanel.tsx` that prints their password, and the `post`
example resource once you have your own.

## Read next

The [berd README](../README.md) covers what the templates share. The
[`bevd/base-lacewing` README](../../bevd/base-lacewing) covers what lacewing does, CSRF, gRPC
with auth, the REST routes and the environment variables.

## Watch out for

- A refresh token works once. Restoring the session in a `useEffect` spends it twice under
  StrictMode in development, and the second call is refused. `useSession` is a query for
  that reason.
- What the server returns depends on who asks. If you add a router, add it to
  `useSetSession` in `useAuth.ts`, or one user's data stays on screen for the next.
