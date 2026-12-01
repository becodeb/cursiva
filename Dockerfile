# Multi-stage: build the Vite bundle, then run the Node server that serves it and
# stores anonymous progress under /data (see docs/27_PERFILES_Y_LLAVE.md).
# Base images are multi-arch (the deploy host is ARM64).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json ./client/
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
# The server has no dependencies: it is plain Node plus the built bundle.
# It listens on 80, the port the previous nginx image used, so the proxy routing the
# domain keeps working unchanged.
ENV NODE_ENV=production \
    PORT=80 \
    DATA_DIR=/data \
    STATIC_DIR=/app/client/dist
WORKDIR /app
COPY server ./server
COPY --from=build /app/client/dist ./client/dist
# /data is owned by the unprivileged user, so the compose volume mounted there
# starts out writable by it.
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 80
CMD ["node", "server/index.mjs"]
