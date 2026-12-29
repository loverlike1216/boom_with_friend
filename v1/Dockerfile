FROM node:24.21.0-bookworm-slim AS build
WORKDIR /src
COPY package*.json tsconfig.json ./
COPY apps ./apps
COPY packages ./packages
COPY scripts/licenses.mjs ./scripts/licenses.mjs
RUN npm ci --no-fund --no-audit && npm run build && node scripts/licenses.mjs

FROM node:24.21.0-bookworm-slim
WORKDIR /game
COPY package*.json ./
RUN npm ci --omit=dev --workspaces=false --ignore-scripts --no-fund --no-audit && mkdir data && chown node:node data
COPY --from=build /src/apps/client/dist ./web
COPY --from=build /src/apps/server/dist/server.cjs ./
ENV HOST=0.0.0.0 PORT=3210 WEB_DIR=web DB_FILE=/game/data/players.sqlite
EXPOSE 3210
USER node
CMD ["node","server.cjs"]
