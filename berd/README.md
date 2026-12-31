# berd

Bun + Elysia + React + Drizzle, on TypeScript 7 only. The backends are the ones from
[`bevd/`](../bevd); the frontend is React instead of Vue.

| Template | Auth | Frontend |
| --- | --- | --- |
| [`base-lacewing`](./base-lacewing) | JWT via [lacewing](https://github.com/Smiduweorc/lacewing) + roles + CSRF | One page, TanStack Query |
| [`base-tanstack`](./base-tanstack) | none | TanStack Router + Query |
| [`base-lacewing-tanstack`](./base-lacewing-tanstack) | as `base-lacewing` | TanStack Router + Query, with a sign-in page and an admin page behind a redirect |

Take a `-tanstack` one if the app will have more than one page.

```sh
npx degit grmlqSOTFTtk/plates/berd/base-lacewing-tanstack my-app
cd my-app
git init
bun install
```

Requires Bun 1.5 or later.

## Backend

It started as a copy of the one in `bevd/`. The [bevd README](../bevd/README.md) describes
the layout and the rule that only `services/` talks to the database.

These parts are different here:

- Lists are paged. Send the id of the last row as `cursor` to get the next one, over tRPC,
  REST or gRPC.
- A query is cancelled after 10 seconds, waiting for a database connection fails after 5,
  and a request body over 1 MB gets a 413.
- In production the app does not start without `CORS_ORIGIN` and, with lacewing,
  `JWT_ISSUER` and `JWT_AUDIENCE`.

There is no rate limiting. Add it to login and register before you go live, and read
[PRODUCTION.md](../bevd/PRODUCTION.md) for the rest.

## Frontend

Only `src/hooks/` imports the tRPC client in `src/lib/trpc.ts`, apart from the files that
set up the app. Components use CSS modules, with shared colours and classes in
`src/style.css`. There is no component library or CSS framework.

## Watch out for

- TypeScript 7 has no `tsserver.js` and not the old compiler API. A tool that imports
  `typescript` as a library, such as typescript-eslint, does not work here. Linting is
  Biome.
- The backend ones are in the [`bevd/base` README](../bevd/base#things-that-will-bite-you).
