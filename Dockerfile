# 1. Build the Vue app.
FROM node:26-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. Keep only what is needed to run it: Express, the API and the built app.
FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV DB_FILE=/data/notes.db
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["node", "server/index.js"]
