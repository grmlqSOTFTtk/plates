# berd/base-tanstack

Bun + Elysia + React + Drizzle with TanStack Router, serving REST, tRPC and gRPC over one
set of services. No authentication: anyone who can reach it can edit every post. For logins
take [`base-lacewing-tanstack`](../base-lacewing-tanstack).

## Run it

```sh
bun install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
bun run db:up && bun run db:push
bun run db:seed           # a few posts
bun run dev               # backend :3000, gRPC :50051, frontend :5173
```

## Delete first

`post` is the example resource: `db/schema.ts`, `services/post.service.ts`, its router, REST
routes, gRPC handler, proto and OpenAPI paths, and in the frontend `hooks/usePosts.ts` with
the routes and components that use it.

## Read next

The [berd README](../README.md) covers what the templates share. The
[`bevd/base` README](../../bevd/base) covers the REST routes, OpenAPI and gRPC.

## Watch out for

- `src/routeTree.gen.ts` is written from `src/routes/` whenever Vite runs. Commit it. A route
  added while Vite is not running is missing from it, and the typecheck fails: start the
  dev server, or run `bunx vite build` in `frontend/`.
