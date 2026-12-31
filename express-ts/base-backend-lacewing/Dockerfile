# Build stage
FROM node:26-alpine AS builder

WORKDIR /app

COPY package*.json ./

# --ignore-scripts keeps `prepare` (lefthook) from running in a directory that
# is not a git repository. Nothing else here needs an install script.
RUN npm ci --ignore-scripts

COPY . .

RUN npm run build

# Production stage
FROM node:26-alpine

WORKDIR /app

# NODE_ENV is not decoration here. config/env.ts defaults it to "development"
# when unset, and app.ts switches helmet's CSP and COEP on only in production -
# so an image without this line ships with those headers turned off, and starts
# perfectly while it does.
ENV NODE_ENV=production
ENV PORT=3000

COPY package*.json ./

# Same reason as above, and lefthook is a devDependency, so it is not even here.
RUN npm ci --omit=dev --ignore-scripts

COPY --from=builder /app/dist ./dist

# utils/logger.ts writes rotating files to /app/logs. Create it and hand it to
# the node user before dropping privileges - an unprivileged process cannot
# mkdir inside a root-owned WORKDIR, and winston fails at startup if it tries.
# Drop the file transports and this can go.
RUN mkdir -p /app/logs && chown -R node:node /app/logs

USER node

EXPOSE ${PORT}

CMD ["node", "dist/main.js"]
