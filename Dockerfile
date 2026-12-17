# Two stages: the first builds the browser game with Vite, the second runs the server with only what it needs.
# Node 22.18 or later runs the server's TypeScript as it is, so the server needs no build step.
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY src/server ./src/server
COPY src/shared ./src/shared
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "src/server/server.ts"]
