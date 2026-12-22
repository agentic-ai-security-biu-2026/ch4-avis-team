FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run check && npm test && npm run build

FROM node:22-bookworm-slim
WORKDIR /app
COPY --from=build /app/dist dist
COPY src src
COPY policies policies
COPY package.json server.ts proof.mjs ./
USER node
CMD ["node", "--experimental-strip-types", "server.ts"]
