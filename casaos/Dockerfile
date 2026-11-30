FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js migrate-mysql.js ./
COPY dist ./dist
CMD ["node", "server.js"]
