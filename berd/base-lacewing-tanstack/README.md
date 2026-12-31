# berd/base-lacewing-tanstack

[`berd/base-lacewing`](../base-lacewing) with TanStack Router: separate pages for the posts,
one post, signing in and the admin's user list.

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

- `src/routeTree.gen.ts` is written from `src/routes/` whenever Vite runs. Commit it. A route
  added while Vite is not running is missing from it, and the typecheck fails: start the
  dev server, or run `bunx vite build` in `frontend/`.
- A page that needs a user checks `context.user` in `beforeLoad`, as `routes/admin.tsx` does.
  That only decides where the visitor goes. The server checks every call.
- `validateSearch` does not remove a key it leaves out: the raw value from the URL comes
  back. Return the key as `undefined`, as `routes/login.tsx` does for `redirect`.
